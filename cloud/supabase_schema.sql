-- ANIMAL BYTE AI — Creator Studio
-- Free-First Cloud PostgreSQL Schema & Row-Level Security (Supabase)
-- Free Tier Limits:
--   - Database: 500 MB PostgreSQL storage
--   - File Storage: 1 GB media storage, 5 GB cached egress/month
--   - Auth: 50,000 Monthly Active Users
--   - Heavy video rendering happens locally (Windows FFmpeg / Android FFmpegKit)
--     or on the Express+FFmpeg Cloud Run backend; only metadata, scripts,
--     calendar schedules, and lightweight thumbnails are synced in Postgres.

create extension if not exists "pgcrypto";

-- 1. Creator Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'hi')),
  default_aspect_ratio text not null default '9:16' check (default_aspect_ratio in ('9:16', '16:9', '1:1')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Synced Video Projects (metadata, scripts, storyboards, timelines, versions)
create table if not exists public.projects (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  species text not null,
  topic text not null,
  mode text not null check (mode in ('auto', 'manual', 'hybrid')),
  language text not null check (language in ('en', 'hi')),
  aspect_ratio text not null check (aspect_ratio in ('9:16', '16:9', '1:1')),
  fps integer not null default 30,
  duration_sec double precision not null default 0,
  status text not null default 'draft',
  thumbnail_url text,
  ai_content jsonb,
  timeline jsonb not null,
  color_grade jsonb not null,
  version integer not null default 1,
  sync_origin text not null default 'web' check (sync_origin in ('web', 'windows', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_user_updated on public.projects(user_id, updated_at desc);

-- 3. Content Calendar & SEO Planner Entries
create table if not exists public.calendar_entries (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id text references public.projects(id) on delete set null,
  title text not null,
  species text not null,
  scheduled_date date not null,
  platform text not null,
  status text not null check (status in ('planned', 'scripted', 'ready', 'scheduled', 'published')),
  seo_title text not null default '',
  seo_description text not null default '',
  seo_tags jsonb not null default '[]'::jsonb,
  hashtags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_calendar_user_date on public.calendar_entries(user_id, scheduled_date asc);

-- 4. Offline Sync Mutation Deduplication Ledger
create table if not exists public.sync_mutations (
  mutation_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null check (entity_type in ('project', 'calendar', 'profile')),
  entity_id text not null,
  action text not null check (action in ('upsert', 'delete')),
  sync_origin text not null check (sync_origin in ('web', 'windows', 'android')),
  processed_at timestamptz not null default now()
);

-- Enable Row-Level Security on every table
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.calendar_entries enable row level security;
alter table public.sync_mutations enable row level security;

-- Strict Per-User Policies
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_upsert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

create policy "projects_all_own" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "calendar_all_own" on public.calendar_entries
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "sync_mutations_all_own" on public.sync_mutations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Private Storage Bucket for Thumbnails & Cloud Media Snapshots (Respects 1GB Free Tier)
insert into storage.buckets (id, name, public)
values ('animal-byte-media', 'animal-byte-media', false)
on conflict (id) do nothing;

create policy "storage_read_own" on storage.objects
  for select using (bucket_id = 'animal-byte-media' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "storage_write_own" on storage.objects
  for insert with check (bucket_id = 'animal-byte-media' and auth.uid()::text = (storage.foldername(name))[1]);

create policy "storage_delete_own" on storage.objects
  for delete using (bucket_id = 'animal-byte-media' and auth.uid()::text = (storage.foldername(name))[1]);
