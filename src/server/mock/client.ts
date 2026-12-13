import "server-only";

import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MOCK_AUTH_COOKIE } from "@/lib/env";
import { syntheticSegments } from "@/server/services/transcription/mock";
import { SYNTHETIC_PATIENTS } from "./seed";
import { DEFAULTS, deleteCascade, getDb, HAS_UPDATED_AT, saveDb, storagePath, type Row } from "./store";

type Result = { data: unknown; error: { message: string } | null };

interface CookieStore {
  get(name: string): { value: string } | undefined;
  set(name: string, value: string, options?: Record<string, unknown>): void;
  delete(name: string): void;
}

const clone = <T>(v: T): T => structuredClone(v);
const err = (message: string): Result => ({ data: null, error: { message } });

/** Split "a, b, alias:table(x, y)" at top-level commas. */
function splitColumns(cols: string) {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of cols) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** In-memory implementation of the subset of the PostgREST query builder used by the app. */
class MockQuery implements PromiseLike<Result> {
  private op: "select" | "insert" | "update" | "delete" = "select";
  private cols = "*";
  private returning = false;
  private filters: ((r: Row) => boolean)[] = [];
  private orderBy: { col: string; asc: boolean } | null = null;
  private limitN: number | null = null;
  private payload: unknown = null;
  private mode: "many" | "one" | "maybe" = "many";

  constructor(
    private readonly table: string,
    private readonly userId: string | null,
    private readonly sourceRows?: Row[],
  ) {}

  select(cols = "*") {
    if (this.op === "select") this.cols = cols;
    else {
      this.returning = true;
      this.cols = cols;
    }
    return this;
  }
  insert(values: unknown) {
    this.op = "insert";
    this.payload = values;
    return this;
  }
  update(values: unknown) {
    this.op = "update";
    this.payload = values;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(col: string, value: unknown) {
    this.filters.push((r) => r[col] === value);
    return this;
  }
  in(col: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[col]));
    return this;
  }
  not(col: string, op: string, value: unknown) {
    if (op === "is" && value === null) this.filters.push((r) => r[col] !== null && r[col] !== undefined);
    return this;
  }
  order(col: string, opts: { ascending?: boolean } = {}) {
    this.orderBy = { col, asc: opts.ascending ?? true };
    return this;
  }
  limit(n: number) {
    this.limitN = n;
    return this;
  }
  returns() {
    return this;
  }
  maybeSingle() {
    this.mode = "maybe";
    return this;
  }
  single() {
    this.mode = "one";
    return this;
  }

  then<A = Result, B = never>(
    onFulfilled?: ((value: Result) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve()
      .then(() => this.execute())
      .then(onFulfilled, onRejected);
  }

  /** Row Level Security equivalent: owner-only, plus shared system templates. */
  private visible(): Row[] {
    const rows = this.sourceRows ?? getDb()[this.table] ?? [];
    if (!this.userId) return [];
    return rows.filter((r) => r.user_id === this.userId || (this.table === "templates" && r.user_id === null));
  }

  private owns(table: string, id: unknown) {
    return getDb()[table].some((r) => r.id === id && r.user_id === this.userId);
  }

  private project(rows: Row[]) {
    const items = splitColumns(this.cols);
    return rows.map((r) => {
      const out: Record<string, unknown> = {};
      for (const item of items) {
        const embed = item.match(/^(\w+):(\w+)\((.*)\)$/);
        if (item === "*") Object.assign(out, clone(r));
        else if (embed) {
          const [, alias, table, inner] = embed;
          const fk = `${table.replace(/s$/, "")}_id`;
          const parent = getDb()[table].find((p) => p.id === r[fk]);
          out[alias] = parent
            ? Object.fromEntries(splitColumns(inner).map((c) => [c, clone(parent[c])]))
            : null;
        } else out[item] = clone(r[item]);
      }
      return out;
    });
  }

  private finish(rows: Row[] | null): Result {
    if (rows === null) return { data: null, error: null };
    const data = this.project(rows);
    if (this.mode === "many") return { data, error: null };
    if (this.mode === "maybe") return data.length > 1 ? err("Multiple rows returned") : { data: data[0] ?? null, error: null };
    return data.length === 1 ? { data: data[0], error: null } : err("Row not found");
  }

  private execute(): Result {
    if (!this.userId) return err("Not authenticated");
    const db = getDb();

    if (this.op === "select") {
      let rows = this.visible().filter((r) => this.filters.every((f) => f(r)));
      if (this.orderBy) {
        const { col, asc } = this.orderBy;
        rows = [...rows].sort((a, b) => String(a[col] ?? "").localeCompare(String(b[col] ?? "")) * (asc ? 1 : -1));
      }
      if (this.limitN !== null) rows = rows.slice(0, this.limitN);
      return this.finish(rows);
    }

    if (this.op === "insert") {
      const now = new Date().toISOString();
      const items = (Array.isArray(this.payload) ? this.payload : [this.payload]) as Record<string, unknown>[];
      const created: Row[] = [];
      for (const item of items) {
        const row: Row = {
          ...(DEFAULTS[this.table]?.() ?? {}),
          ...clone(item),
          id: (item.id as string) ?? randomUUID(),
          user_id: this.userId,
          created_at: now,
          ...(HAS_UPDATED_AT.has(this.table) ? { updated_at: now } : {}),
        };
        // Same cross-tenant checks as the SQL policies.
        for (const [col, parent] of [
          ["session_id", "sessions"],
          ["patient_id", "patients"],
          ["document_id", "documents"],
        ] as const) {
          if (row[col] != null && !this.owns(parent, row[col])) return err(`Invalid ${col}`);
        }
        if (this.table === "recordings" && !String(row.storage_path).startsWith(`${this.userId}/${row.session_id}/`)) {
          return err("Invalid storage path");
        }
        created.push(row);
      }
      db[this.table].push(...created);
      saveDb();
      return this.finish(this.returning ? created : null);
    }

    if (this.op === "update") {
      const patch = clone(this.payload) as Record<string, unknown>;
      if (patch.patient_id != null && !this.owns("patients", patch.patient_id)) return err("Invalid patient_id");
      const rows = this.visible().filter((r) => r.user_id === this.userId && this.filters.every((f) => f(r)));
      const now = new Date().toISOString();
      for (const r of rows) Object.assign(r, patch, HAS_UPDATED_AT.has(this.table) ? { updated_at: now } : {});
      saveDb();
      return this.finish(this.returning ? rows : null);
    }

    const ids = new Set(
      this.visible()
        .filter((r) => r.user_id === this.userId && this.filters.every((f) => f(r)))
        .map((r) => r.id),
    );
    deleteCascade(this.table, ids);
    saveDb();
    return { data: null, error: null };
  }
}

function searchSessions(userId: string, q: string): Row[] {
  const db = getDb();
  const term = q.toLowerCase();
  const has = (v: unknown) => typeof v === "string" && v.toLowerCase().includes(term);
  return db.sessions
    .filter((s) => s.user_id === userId)
    .filter((s) => {
      const patient = db.patients.find((p) => p.id === s.patient_id);
      return (
        has(s.title) ||
        has(patient?.full_name) ||
        has(s.context) ||
        has(s.observations) ||
        db.transcripts.some((t) => t.session_id === s.id && has(t.full_text)) ||
        db.documents.some((d) => d.session_id === s.id && has(d.content_html))
      );
    })
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 100);
}

/** First sign-in: synthetic patients plus one ready-to-draft sample consultation. */
function seedUser(userId: string) {
  const db = getDb();
  const now = Date.now();
  const iso = (offsetMin: number) => new Date(now - offsetMin * 60_000).toISOString();
  const patients = SYNTHETIC_PATIENTS.map((p, i) => ({
    ...DEFAULTS.patients(),
    ...p,
    id: randomUUID(),
    user_id: userId,
    is_synthetic: true,
    created_at: iso(60 - i),
    updated_at: iso(60 - i),
  }));
  db.patients.push(...patients);

  const segments = syntheticSegments("en");
  const sessionId = randomUUID();
  db.sessions.push({
    ...DEFAULTS.sessions(),
    id: sessionId,
    user_id: userId,
    patient_id: patients[0].id,
    title: "Persistent cough — sample consultation",
    status: "transcribed",
    consent_obtained_at: iso(30),
    consent_method: "verbal",
    context: "Synthetic demo session. Known hypertension; ex-smoker (quit 3 years ago).",
    duration_seconds: segments.at(-1)?.end ?? 0,
    created_at: iso(30),
    updated_at: iso(30),
  });
  db.transcripts.push({
    ...DEFAULTS.transcripts(),
    id: randomUUID(),
    user_id: userId,
    session_id: sessionId,
    provider: "mock",
    language: "en",
    segments,
    speaker_labels: { "0": "Clinician", "1": "Patient" },
    full_text: segments.map((s) => s.text).join(" "),
    created_at: iso(29),
  });
}

function currentUser(cookies: CookieStore) {
  const id = cookies.get(MOCK_AUTH_COOKIE)?.value;
  if (!id) return null;
  const user = getDb().users.find((u) => u.id === id);
  return user ? { id: user.id, email: user.email as string, aud: "authenticated", app_metadata: {}, user_metadata: {} } : null;
}

/** Drop-in stand-in for the Supabase server client in demo mode. */
export function createMockClient(cookies: CookieStore): SupabaseClient {
  const userId = () => currentUser(cookies)?.id ?? null;

  const signIn = async ({ email }: { email: string; password: string }) => {
    const db = getDb();
    let user = db.users.find((u) => u.email === email.toLowerCase());
    if (!user) {
      user = { id: randomUUID(), email: email.toLowerCase(), created_at: new Date().toISOString() };
      db.users.push(user);
      seedUser(user.id);
      saveDb();
    }
    try {
      cookies.set(MOCK_AUTH_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    } catch {
      // Read-only cookie context (Server Component).
    }
    return { data: { user: currentUser(cookies) ?? { id: user.id }, session: { user } }, error: null };
  };

  const auth = {
    getUser: async () => {
      const user = currentUser(cookies);
      return user ? { data: { user }, error: null } : { data: { user: null }, error: { message: "Not signed in" } };
    },
    getClaims: async () => {
      const user = currentUser(cookies);
      return { data: user ? { claims: { sub: user.id, email: user.email } } : null, error: null };
    },
    signInWithPassword: signIn,
    signUp: async (creds: { email: string; password: string }) => signIn(creds),
    signOut: async () => {
      try {
        cookies.delete(MOCK_AUTH_COOKIE);
      } catch {
        // ignore
      }
      return { error: null };
    },
    exchangeCodeForSession: async () => ({ data: null, error: null }),
  };

  const owned = (p: string) => {
    const uid = userId();
    return !!uid && p.startsWith(`${uid}/`) && !p.includes("..");
  };

  const storage = {
    from: () => ({
      upload: async (p: string, body: Blob | ArrayBuffer) => {
        if (!owned(p)) return err("Forbidden");
        const file = storagePath(p);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        const buf = body instanceof ArrayBuffer ? Buffer.from(body) : Buffer.from(await body.arrayBuffer());
        fs.writeFileSync(file, buf);
        return { data: { path: p }, error: null };
      },
      download: async (p: string) => {
        if (!owned(p)) return err("Forbidden");
        try {
          return { data: new Blob([fs.readFileSync(storagePath(p))]), error: null };
        } catch {
          return err("Object not found");
        }
      },
      createSignedUrl: async (p: string) =>
        owned(p) ? { data: { signedUrl: `/api/mock/storage?path=${encodeURIComponent(p)}` }, error: null } : err("Forbidden"),
      remove: async (paths: string[]) => {
        for (const p of paths) if (owned(p)) fs.rmSync(storagePath(p), { force: true });
        return { data: null, error: null };
      },
    }),
  };

  const client = {
    auth,
    storage,
    from: (table: string) => new MockQuery(table, userId()),
    rpc: (fn: string, args: { q?: string }) => {
      const uid = userId();
      const rows = fn === "search_sessions" && uid ? searchSessions(uid, args.q ?? "") : [];
      return new MockQuery("sessions", uid, rows);
    },
  };

  return client as unknown as SupabaseClient;
}
