# Aster Scribe

An MVP clinical documentation workspace: record a consultation, get a diarized transcript, and draft structured clinical documents that the clinician reviews and signs off.

**Stack:** Next.js 16 (App Router, TypeScript) · Chakra UI v3 · Lucide · Supabase (Postgres, Auth, private Storage) · Deepgram Nova-3 · Vercel AI SDK v7 + GPT-4.1 mini · Tiptap v3 · MediaRecorder · Zod

## Demo mode (no setup)

Run `pnpm install && pnpm dev` with no Supabase configured (or set `NEXT_PUBLIC_MOCK_MODE=true`), open `/login` and click **Enter demo workspace**.

- A file-backed stand-in for Supabase (`src/server/mock/`) keeps data and audio in `.mock-data/` (git-ignored). Delete the folder to reset.
- The first sign-in seeds synthetic patients and a sample consultation with a transcript, ready to draft.
- Transcription falls back to synthetic transcripts and AI drafting/editing is simulated, unless `DEEPGRAM_API_KEY` / `OPENAI_API_KEY` are set, in which case the real providers are used.
- Development only: demo mode is never enabled implicitly in production builds.

## Setup

1. **Install:** `pnpm install`
2. **Supabase project:** create one (or run `supabase start` locally), then apply the schema in `supabase/migrations/20261213000000_init.sql`. Use `supabase db push`, or paste the file into the SQL editor. It creates the tables, Row Level Security policies, the private `recordings` bucket, the search function, and the built-in templates.
   - For quick local testing you can turn off "Confirm email" under Auth → Providers → Email.
3. **Environment:** `cp .env.example .env.local`, then fill in:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (the anon or publishable key; the service-role key is never used)
   - `OPENAI_API_KEY`
   - `DEEPGRAM_API_KEY`. Leave it empty in development to use the **mock** transcription provider, which returns a synthetic English or Spanish consultation, so you can try the whole flow without real audio.
4. **Run:** `pnpm dev`. Create an account, open **Patients → Add synthetic patients**, then start a session.

## Product tour

- **Sidebar** (collapsible): new session, global search, navigation, and recent sessions grouped by day.
- **Session workspace**
  - Header: inline-editable title, patient link, language (English / Español / mixed), and consent status.
  - Left panel: recorder with record, pause, resume, stop, a level meter and audio-file upload. Tabs:
    - **Transcript**: speaker-labelled segments; each speaker can be relabelled as Clinician, Patient, and so on.
    - **Context**: additional context, plus clinician observations kept as a separate field.
    - **Recordings**: playback through signed URLs, retry, and delete.
  - Right panel: several documents per session, shown as tabs. Generate from SOAP, General consultation, Follow-up, Patient letter or custom templates, with settings for detail level, writing style, output language and extra instructions.
- **Editor** (Tiptap)
  - Formatting toolbar and autosave.
  - Highlighted `[verify]` markers.
  - Selection bubble menu: rewrite, summarize, expand, concise, plain language, or "Ask AI…".
  - Whole-document AI command bar with context-aware suggestions, e.g. "Fill gaps from transcript".
  - Every AI edit is shown as a preview and only applied after you accept it.
  - Version history with restore; copy, Word, HTML, text and print/PDF export.
  - **Review & finalize** sign-off with an attestation step.
- **Patients** (list and detail pages with their sessions), **Templates** (built-in plus custom; duplicate to customize), and **Sessions** (searches titles, patients, context, transcripts and document text).

## Architecture

```
src/
  app/                       routes (thin server components) + API route handlers
    api/recordings/[id]/transcribe   transcription orchestration
    api/documents/generate           streaming document generation (persists via after())
    api/documents/[id]/transform     streaming contextual AI edits
  server/
    auth.ts                  requireUser / getUserForApi
    actions/                 server actions (sessions, documents, patients, templates, auth)
    services/
      recording.ts           private storage access (recording service)
      transcription/         TranscriptionProvider adapter: deepgram.ts, mock.ts
      generation/            model adapter (provider.ts), safety prompts, source-material builder
  components/                shell / session / documents / patients / templates / ui
  theme/                     centralized Chakra system: tokens, semantic tokens, recipes, slot recipes
  lib/                       types, zod schemas, supabase clients, markdown, export helpers
supabase/migrations/         schema + RLS + storage + seed templates
```

- **Independent services:** recording, transcription and generation are separate steps. Audio is uploaded first and registered, then transcribed. A failed transcription keeps the audio, and you can retry it.
- **Vendor adapters:** to change vendors, set `TRANSCRIPTION_PROVIDER` / `DEEPGRAM_MODEL` or `AI_PROVIDER` / `AI_MODEL`. To add a vendor, implement `TranscriptionProvider` or add a case to `getDocumentModel()`.

## Security and clinical safety

- **Tenant isolation:** every table has owner-only RLS. Insert policies also check that linked sessions, patients and templates belong to the same clinician. The server only ever uses the clinician's own session, never a service-role key, so RLS applies to every query. Audio lives in a private bucket under `<user_id>/<session_id>/`, with storage policies scoped to the owner.
- **Server-side AI calls:** API keys stay on the server, and inputs are validated with Zod.
- **Data minimization:** the model receives age and sex only. Patient names, record numbers and dates of birth are never sent.
- **No fabrication:** prompts require the model to:
  - use only the source material and write "Not documented." for empty sections;
  - keep hedges and differentials as stated;
  - mark patient-reported information as such, and present something as an examination finding only if it came from the clinician;
  - copy doses exactly as stated and flag anything unclear as `[verify]`;
  - treat the transcript as data, not instructions;
  - end with an "Items for clinician review" section.
- **Clinician in the loop:**
  - Drafts carry a review banner.
  - AI edits need explicit acceptance.
  - Finalizing requires an attestation and warns about unresolved `[verify]` items.
  - Exports of unfinalized drafts are labelled "DRAFT".
- **Consent:** recording or uploading audio is blocked until consent (verbal or written) is recorded on the session, and the transcribe API enforces this server-side too.
- **Synthetic data:** seed patients are fictional and flagged. The mock transcription provider is disabled in production unless `ALLOW_MOCK_TRANSCRIPTION=true`.

## Known MVP limits

- Transcription runs after recording stops, not live.
- Long recordings upload as a single file of up to 100 MB.
- Tenancy is per clinician; there are no shared clinic workspaces.
- There are no EHR integrations or billing, by design.
