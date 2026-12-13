-- Clinical scribe MVP schema
-- Tenant model: every row is owned by a clinician (auth.users.id). Row Level
-- Security restricts every table and the private storage bucket to its owner.
-- The application never uses the service-role key, so RLS is always enforced.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Patients
-- ---------------------------------------------------------------------------
create table public.patients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 200),
  date_of_birth date,
  sex text check (sex in ('female', 'male', 'other', 'unknown')),
  external_id text,
  notes text not null default '',
  is_synthetic boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index patients_user_idx on public.patients (user_id, full_name);
create trigger patients_updated_at before update on public.patients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Templates (user_id null = built-in system template, read-only)
-- ---------------------------------------------------------------------------
create table public.templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  category text not null default 'custom'
    check (category in ('soap', 'consultation', 'follow_up', 'letter', 'custom')),
  instructions text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index templates_user_idx on public.templates (user_id);
create trigger templates_updated_at before update on public.templates
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Sessions (one consultation)
-- ---------------------------------------------------------------------------
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  title text not null default 'Untitled session',
  language text not null default 'en' check (language in ('en', 'es', 'multi')),
  status text not null default 'draft'
    check (status in ('draft', 'recorded', 'transcribed', 'documented')),
  consent_obtained_at timestamptz,
  consent_method text check (consent_method in ('verbal', 'written')),
  context text not null default '',
  observations text not null default '',
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sessions_user_idx on public.sessions (user_id, created_at desc);
create index sessions_patient_idx on public.sessions (patient_id);
create trigger sessions_updated_at before update on public.sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Recordings (audio lives in the private "recordings" storage bucket)
-- ---------------------------------------------------------------------------
create table public.recordings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null,
  duration_seconds integer,
  size_bytes bigint,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'transcribing', 'transcribed', 'failed')),
  error text,
  created_at timestamptz not null default now()
);
create index recordings_session_idx on public.recordings (session_id, created_at);

-- ---------------------------------------------------------------------------
-- Transcripts (diarized segments)
-- ---------------------------------------------------------------------------
create table public.transcripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  recording_id uuid references public.recordings(id) on delete cascade,
  provider text not null,
  language text,
  segments jsonb not null default '[]'::jsonb,
  speaker_labels jsonb not null default '{}'::jsonb,
  full_text text not null default '',
  created_at timestamptz not null default now()
);
create index transcripts_session_idx on public.transcripts (session_id, created_at);

-- ---------------------------------------------------------------------------
-- Documents + version history
-- ---------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid not null references public.sessions(id) on delete cascade,
  template_id uuid references public.templates(id) on delete set null,
  title text not null default 'Clinical note',
  content_html text not null default '',
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'final')),
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index documents_session_idx on public.documents (session_id, created_at);
create trigger documents_updated_at before update on public.documents
  for each row execute function public.set_updated_at();

create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  content_html text not null,
  source text not null
    check (source in ('generated', 'ai_edit', 'manual', 'autosave', 'finalized', 'restored')),
  note text,
  created_at timestamptz not null default now()
);
create index document_versions_doc_idx on public.document_versions (document_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security: owner-only access, and cross-references must point at
-- rows the same owner holds (prevents linking into another tenant's data).
-- ---------------------------------------------------------------------------
alter table public.patients enable row level security;
alter table public.templates enable row level security;
alter table public.sessions enable row level security;
alter table public.recordings enable row level security;
alter table public.transcripts enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;

create policy patients_owner on public.patients for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy templates_read on public.templates for select to authenticated
  using (user_id is null or user_id = auth.uid());
create policy templates_insert on public.templates for insert to authenticated
  with check (user_id = auth.uid());
create policy templates_update on public.templates for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy templates_delete on public.templates for delete to authenticated
  using (user_id = auth.uid());

create policy sessions_owner on public.sessions for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (patient_id is null or exists (
      select 1 from public.patients p where p.id = patient_id and p.user_id = auth.uid()))
  );

create policy recordings_owner on public.recordings for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.sessions s where s.id = session_id and s.user_id = auth.uid())
    and storage_path like auth.uid()::text || '/' || session_id::text || '/%'
  );

create policy transcripts_owner on public.transcripts for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.sessions s where s.id = session_id and s.user_id = auth.uid())
  );

create policy documents_owner on public.documents for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.sessions s where s.id = session_id and s.user_id = auth.uid())
    and (template_id is null or exists (
      select 1 from public.templates t
      where t.id = template_id and (t.user_id is null or t.user_id = auth.uid())))
  );

create policy document_versions_owner on public.document_versions for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Search (security invoker: RLS applies, so results are tenant-scoped)
-- ---------------------------------------------------------------------------
create or replace function public.search_sessions(q text)
returns setof public.sessions
language sql stable security invoker
set search_path = public
as $$
  with term as (
    select '%' || replace(replace(replace(coalesce(q, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select s.*
  from public.sessions s
  left join public.patients p on p.id = s.patient_id, term
  where s.title ilike term.pattern
     or p.full_name ilike term.pattern
     or s.context ilike term.pattern
     or s.observations ilike term.pattern
     or exists (select 1 from public.transcripts t
                where t.session_id = s.id and t.full_text ilike term.pattern)
     or exists (select 1 from public.documents d
                where d.session_id = s.id and d.content_html ilike term.pattern)
  order by s.created_at desc
  limit 100;
$$;

-- ---------------------------------------------------------------------------
-- Private storage for audio: objects live at <user_id>/<session_id>/<file>
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('recordings', 'recordings', false, 104857600)
on conflict (id) do update set public = false;

create policy recordings_read_own on storage.objects for select to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy recordings_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);
create policy recordings_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'recordings' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------
-- Built-in templates
-- ---------------------------------------------------------------------------
insert into public.templates (user_id, name, description, category, instructions) values
(null, 'SOAP note', 'Subjective, Objective, Assessment and Plan.', 'soap',
$t$Sections, in this order:
## Subjective
Presenting complaint, history of presenting complaint, relevant past history, medications and allergies as reported by the patient.
## Objective
Vital signs, examination findings and test results stated by the clinician or included in the clinician observations. Never infer findings from symptoms.
## Assessment
The clinician's stated impression or differential, keeping their exact level of certainty. If the clinician did not state one, write "Not documented."
## Plan
Investigations, treatment, medications (exactly as stated), safety-netting advice, referrals and follow-up that were actually discussed.$t$),
(null, 'General consultation', 'Narrative consultation note for a general visit.', 'consultation',
$t$Sections, in this order:
## Reason for visit
## History of presenting complaint
## Relevant history
Past medical history, medications, allergies, social and family history that were discussed.
## Examination
Only findings stated by the clinician.
## Impression
## Plan
## Patient education and safety-netting$t$),
(null, 'Follow-up visit', 'Progress since the last visit and next steps.', 'follow_up',
$t$Sections, in this order:
## Reason for follow-up
## Interval history
Changes since the last visit as reported by the patient: symptoms, adherence, side effects.
## Current medications
Exactly as stated; flag anything unclear.
## Examination and results
## Assessment of progress
## Plan and next review$t$),
(null, 'Patient summary letter', 'Plain-language summary for the patient.', 'letter',
$t$Write a short letter addressed to the patient in plain, warm language (reading age about 12).
Paragraphs: what we discussed, what we found (only what the clinician stated), what happens next, when to seek urgent help (only advice actually given).
Avoid jargon; do not add advice that was not discussed. Sign off as "Your care team".$t$);
