import { NextResponse } from "next/server";
import { MOCK_MODE, RECORDINGS_BUCKET } from "@/lib/env";
import { getUserForApi } from "@/server/auth";

/** Demo-mode stand-in for Supabase Storage: owner-scoped upload and playback of local audio. */
async function guard(req: Request) {
  if (!MOCK_MODE) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  const auth = await getUserForApi();
  if (!auth) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const objectPath = new URL(req.url).searchParams.get("path") ?? "";
  if (!objectPath.startsWith(`${auth.user.id}/`) || objectPath.includes("..")) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { auth, objectPath };
}

export async function POST(req: Request) {
  const g = await guard(req);
  if ("error" in g) return g.error;
  const body = await req.arrayBuffer();
  if (body.byteLength > 100 * 1024 * 1024) return NextResponse.json({ error: "File too large" }, { status: 413 });
  const { error } = await g.auth.supabase.storage.from(RECORDINGS_BUCKET).upload(g.objectPath, body);
  return error ? NextResponse.json({ error: error.message }, { status: 400 }) : NextResponse.json({ path: g.objectPath });
}

export async function GET(req: Request) {
  const g = await guard(req);
  if ("error" in g) return g.error;
  const { data, error } = await g.auth.supabase.storage.from(RECORDINGS_BUCKET).download(g.objectPath);
  if (error || !data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const ext = g.objectPath.split(".").pop() ?? "webm";
  const type = { webm: "audio/webm", ogg: "audio/ogg", m4a: "audio/mp4", mp3: "audio/mpeg", wav: "audio/wav" }[ext] ?? "application/octet-stream";
  return new Response(data, { headers: { "Content-Type": type, "Cache-Control": "private, no-store" } });
}
