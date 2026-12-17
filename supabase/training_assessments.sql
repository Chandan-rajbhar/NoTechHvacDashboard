-- ============================================================================
-- Training & Assessments Schema + Video Storage Bucket
-- Idempotent migration for NoTech HVAC Admin Dashboard
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Assessments Table
create table if not exists public.training_assessments (
  id text primary key,
  title text not null,
  category text not null default 'Onboarding',
  description text not null default '',
  status text not null default 'Active',
  question_layout text not null default 'flat',
  total_questions integer not null default 10,
  total_marks integer not null default 10,
  pass_mark integer not null default 8,
  video_title text not null default '',
  video_url text not null default '',
  video_file_name text not null default '',
  video_status text not null default 'Active',
  sections jsonb not null default '[]'::jsonb,
  questions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Contractor Assessment Results Table
create table if not exists public.contractor_assessment_results (
  id uuid primary key default gen_random_uuid(),
  assessment_id text not null references public.training_assessments(id) on delete cascade,
  contractor_id text not null,
  contractor_name text not null,
  company text not null default '',
  avatar text not null default '',
  video_completed boolean not null default false,
  video_progress integer not null default 0,
  score integer not null default 0,
  max_score integer not null default 10,
  passed boolean not null default false,
  completed_at text not null default 'In Progress',
  breakdown jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.contractor_assessment_results
  drop constraint if exists contractor_assessment_results_assessment_id_contractor_id_key;

create index if not exists idx_contractor_assessment_results_lookup
  on public.contractor_assessment_results(assessment_id, contractor_id, updated_at desc);

-- 3. RLS Policies
alter table public.training_assessments enable row level security;
alter table public.contractor_assessment_results enable row level security;

drop policy if exists "Authenticated read training_assessments" on public.training_assessments;
create policy "Authenticated read training_assessments"
  on public.training_assessments for select
  to authenticated using (true);

drop policy if exists "Authenticated write training_assessments" on public.training_assessments;
create policy "Authenticated write training_assessments"
  on public.training_assessments for all
  to authenticated using (true) with check (true);

drop policy if exists "Authenticated read contractor_assessment_results" on public.contractor_assessment_results;
create policy "Authenticated read contractor_assessment_results"
  on public.contractor_assessment_results for select
  to authenticated using (true);

drop policy if exists "Authenticated write contractor_assessment_results" on public.contractor_assessment_results;
create policy "Authenticated write contractor_assessment_results"
  on public.contractor_assessment_results for all
  to authenticated using (true) with check (true);

-- 4. Storage Bucket for Training Videos
insert into storage.buckets (id, name, public)
values ('training-videos', 'training-videos', true)
on conflict (id) do nothing;

drop policy if exists "Public read training-videos" on storage.objects;
create policy "Public read training-videos"
  on storage.objects for select
  to public using (bucket_id = 'training-videos');

drop policy if exists "Authenticated upload training-videos" on storage.objects;
create policy "Authenticated upload training-videos"
  on storage.objects for insert
  to authenticated with check (bucket_id = 'training-videos');

drop policy if exists "Authenticated update training-videos" on storage.objects;
create policy "Authenticated update training-videos"
  on storage.objects for update
  to authenticated using (bucket_id = 'training-videos');

drop policy if exists "Authenticated delete training-videos" on storage.objects;
create policy "Authenticated delete training-videos"
  on storage.objects for delete
  to authenticated using (bucket_id = 'training-videos');
