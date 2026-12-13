import "server-only";

import fs from "node:fs";
import path from "node:path";
import { SYSTEM_TEMPLATES } from "./seed";

/**
 * Local, file-backed data store for demo mode. Development only: it keeps all
 * tables in one JSON file and audio files on disk under .mock-data/.
 */
export type Row = Record<string, unknown> & { id: string };
export type Tables = Record<string, Row[]>;

const TABLES = [
  "users",
  "patients",
  "templates",
  "sessions",
  "recordings",
  "transcripts",
  "documents",
  "document_versions",
] as const;

export const DATA_DIR = process.env.MOCK_DATA_DIR ?? path.join(process.cwd(), ".mock-data");
const DB_FILE = path.join(DATA_DIR, "db.json");
export const STORAGE_DIR = path.join(DATA_DIR, "storage");

const g = globalThis as unknown as { __asterMockDb?: Tables };

function initial(): Tables {
  const now = new Date().toISOString();
  const db = Object.fromEntries(TABLES.map((t) => [t, [] as Row[]])) as Tables;
  db.templates = SYSTEM_TEMPLATES.map((t) => ({ ...t, user_id: null, created_at: now, updated_at: now }));
  return db;
}

export function getDb(): Tables {
  if (g.__asterMockDb) return g.__asterMockDb;
  let db: Tables;
  try {
    db = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Tables;
    for (const t of TABLES) db[t] ??= [];
  } catch {
    db = initial();
  }
  g.__asterMockDb = db;
  return db;
}

export function saveDb() {
  const db = getDb();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

/** Column defaults mirroring the SQL schema. */
export const DEFAULTS: Record<string, () => Record<string, unknown>> = {
  patients: () => ({ notes: "", is_synthetic: false, date_of_birth: null, sex: null, external_id: null }),
  templates: () => ({ description: "", category: "custom" }),
  sessions: () => ({
    patient_id: null,
    title: "Untitled session",
    language: "en",
    status: "draft",
    consent_obtained_at: null,
    consent_method: null,
    context: "",
    observations: "",
    duration_seconds: 0,
  }),
  recordings: () => ({ status: "uploaded", error: null, duration_seconds: null, size_bytes: null }),
  transcripts: () => ({ recording_id: null, language: null, segments: [], speaker_labels: {}, full_text: "" }),
  documents: () => ({ template_id: null, title: "Clinical note", content_html: "", settings: {}, status: "draft", finalized_at: null }),
  document_versions: () => ({ note: null }),
};

export const HAS_UPDATED_AT = new Set(["patients", "templates", "sessions", "documents"]);

/** Foreign keys: child table → [column, parent table, on delete]. */
export const FOREIGN_KEYS: { table: string; column: string; parent: string; onDelete: "cascade" | "set null" }[] = [
  { table: "sessions", column: "patient_id", parent: "patients", onDelete: "set null" },
  { table: "recordings", column: "session_id", parent: "sessions", onDelete: "cascade" },
  { table: "transcripts", column: "session_id", parent: "sessions", onDelete: "cascade" },
  { table: "transcripts", column: "recording_id", parent: "recordings", onDelete: "cascade" },
  { table: "documents", column: "session_id", parent: "sessions", onDelete: "cascade" },
  { table: "documents", column: "template_id", parent: "templates", onDelete: "set null" },
  { table: "document_versions", column: "document_id", parent: "documents", onDelete: "cascade" },
];

export function deleteCascade(table: string, ids: Set<string>) {
  if (ids.size === 0) return;
  const db = getDb();
  db[table] = db[table].filter((r) => !ids.has(r.id));
  for (const fk of FOREIGN_KEYS.filter((f) => f.parent === table)) {
    if (fk.onDelete === "set null") {
      for (const r of db[fk.table]) if (ids.has(r[fk.column] as string)) r[fk.column] = null;
    } else {
      const childIds = new Set(db[fk.table].filter((r) => ids.has(r[fk.column] as string)).map((r) => r.id));
      deleteCascade(fk.table, childIds);
    }
  }
}

export function storagePath(objectPath: string) {
  const resolved = path.resolve(STORAGE_DIR, objectPath);
  if (!resolved.startsWith(path.resolve(STORAGE_DIR) + path.sep)) throw new Error("Invalid path");
  return resolved;
}
