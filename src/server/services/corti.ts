import "server-only";

/**
 * Corti integration (ambient surgical consultation → clinical note).
 *
 * Everything that touches the client secret lives here: the browser only ever
 * receives a short-lived (5 min) access token, minted by /api/corti/token.
 *
 * Docs: https://docs.corti.ai/authentication/quickstart ·
 *       https://docs.corti.ai/textgen/quickstart
 */

const ENVIRONMENT = process.env.CORTI_ENVIRONMENT || "us";
const TENANT = process.env.CORTI_TENANT ?? "";
const CLIENT_ID = process.env.CORTI_CLIENT_ID ?? "";
const CLIENT_SECRET = process.env.CORTI_CLIENT_SECRET ?? "";

/** Optional: pre-selects a template in the picker. */
export const CORTI_TEMPLATE_ID = process.env.CORTI_TEMPLATE_ID ?? "";

/** Whether the server has everything it needs to run the ambient flow. */
export const CORTI_CONFIGURED = Boolean(TENANT && CLIENT_ID && CLIENT_SECRET);

const API_BASE = `https://api.${ENVIRONMENT}.corti.app/v2`;
const TOKEN_URL = `https://auth.${ENVIRONMENT}.corti.app/realms/${TENANT}/protocol/openid-connect/token`;

/** Refresh this many seconds before the token actually expires. */
const SKEW_SECONDS = 30;

/**
 * Two different tokens, because Corti scopes them to one context each: the REST
 * API rejects a token carrying `streams` with 403 ("scope is not allowed in
 * this context"), and the streaming WebSocket needs exactly that scope.
 */
const SCOPES = { api: "openid", stream: "openid streams" } as const;

const cache: Record<keyof typeof SCOPES, { accessToken: string; expiresAt: number } | null> = {
  api: null,
  stream: null,
};

async function requestToken(scope: string) {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      grant_type: "client_credentials",
      scope,
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(json.error_description ?? json.error ?? `Corti auth failed (${res.status})`);
  }
  return { accessToken: json.access_token, expiresIn: json.expires_in ?? 300 };
}

/**
 * Seconds left on a JWT, read from its own `exp` claim. Preferred over
 * `expires_in`, which is relative to when the token was minted rather than to
 * when we received it: a replayed or slow response would otherwise look fresh
 * and we would cache an already-expired token.
 */
function secondsLeft(accessToken: string, fallback: number): number {
  try {
    const { exp } = JSON.parse(Buffer.from(accessToken.split(".")[1], "base64url").toString()) as { exp?: number };
    if (typeof exp === "number") return exp - Math.floor(Date.now() / 1000);
  } catch {
    // Not a readable JWT: trust expires_in.
  }
  return fallback;
}

/**
 * Access token for one context, cached in memory until shortly before expiry.
 * Use "api" for REST calls and "stream" for the token handed to the browser.
 */
export async function getAccessToken(
  context: keyof typeof SCOPES = "api",
  { fresh = false }: { fresh?: boolean } = {},
): Promise<{ accessToken: string; expiresIn: number }> {
  if (!CORTI_CONFIGURED) throw new Error("Corti is not configured on this server.");

  const now = Date.now();
  const hit = cache[context];
  if (!fresh && hit && hit.expiresAt > now) {
    return { accessToken: hit.accessToken, expiresIn: Math.floor((hit.expiresAt - now) / 1000) };
  }

  const token = await requestToken(SCOPES[context]);
  const expiresIn = secondsLeft(token.accessToken, token.expiresIn);
  cache[context] = { accessToken: token.accessToken, expiresAt: now + Math.max(expiresIn - SKEW_SECONDS, 1) * 1000 };
  return { accessToken: token.accessToken, expiresIn };
}

interface CortiError {
  detail?: string;
  type?: string;
  validationErrors?: unknown;
}

async function send(path: string, init: RequestInit | undefined, fresh: boolean) {
  const { accessToken } = await getAccessToken("api", { fresh });
  return fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Tenant-Name": TENANT,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
  });
}

async function cortiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  let res = await send(path, init, false);
  // A 401 means the cached token was already dead (clock skew, early
  // revocation): mint a new one and try once more before giving up.
  if (res.status === 401) res = await send(path, init, true);

  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 500);
    try {
      detail = (JSON.parse(text) as CortiError).detail ?? detail;
    } catch {
      // Non-JSON body: keep the raw text.
    }
    throw new Error(`Corti ${path} failed (${res.status})${detail ? `: ${detail}` : ""}`);
  }
  return JSON.parse(text) as T;
}

/**
 * One interaction per recorded consultation. Corti persists the audio,
 * transcript and facts under it, so the note can later be generated from the
 * interactionId alone.
 */
export async function createInteraction(): Promise<{ interactionId: string }> {
  const { interactionId } = await cortiFetch<{ interactionId: string; websocketUrl?: string }>("/interactions", {
    method: "POST",
    body: JSON.stringify({
      encounter: {
        identifier: crypto.randomUUID(),
        status: "in-progress",
        type: "consultation",
      },
    }),
  });
  return { interactionId };
}

export interface CortiTemplate {
  id: string;
  name: string;
  description?: string;
}

/** Guided-document templates available in English, for the note picker. */
export async function listTemplates(): Promise<CortiTemplate[]> {
  const templates = await cortiFetch<CortiTemplate[]>("/documents/templates/?lang=en");
  return [...templates].sort((a, b) => a.name.localeCompare(b.name));
}

export interface CortiNote {
  /** Template sections, in template order. */
  sections: { sectionId: string; heading: string }[];
  /** Rendered text per sectionId. */
  stringDocument: Record<string, string>;
}

/**
 * Generate the note from the configured template. Only safe once recording has
 * stopped and `processing` is false, so the interaction holds the full
 * transcript and facts.
 */
export async function generateDocument(interactionId: string, templateId: string): Promise<CortiNote> {
  const { document } = await cortiFetch<{ document: CortiNote }>("/documents/", {
    method: "POST",
    body: JSON.stringify({
      outputLanguage: "en-US",
      interactionId,
      templateRef: { templateId },
    }),
  });
  return { sections: document.sections ?? [], stringDocument: document.stringDocument ?? {} };
}
