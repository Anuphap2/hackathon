-- 1st-ep tables for Supabase. Safe to run more than once; it never drops data.
-- Only the server's secret key can reach these tables: row level security is on with no policies.

create table if not exists public.users (
  user_hash text primary key,
  display_name text not null default 'Learner',
  vark_mode text not null check (vark_mode in ('V', 'A', 'R', 'K')),
  consent_core boolean not null default true,
  consent_ai boolean not null default false,
  consent_analytics boolean not null default false,
  daily_minutes integer not null default 5,
  streak_count integer not null default 0,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  expires_at timestamptz not null
);

create table if not exists public.proofs (
  id text primary key,
  user_hash text not null,
  mission_id text not null,
  topic_id text,
  roadmap_step integer,
  topic_title text not null,
  template_type text not null check (template_type in ('matching', 'visual', 'read', 'audio')),
  vark_mode text not null check (vark_mode in ('V', 'A', 'R', 'K')),
  sanitized_summary text not null,
  redacted_pii_types jsonb not null default '[]'::jsonb,
  auditor_feedback text not null,
  flex_message jsonb not null,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create table if not exists public.roadmaps (
  roadmap_key text primary key,
  user_hash text not null,
  topic_id text not null,
  topic_title text not null,
  steps jsonb not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  expires_at timestamptz not null
);

create table if not exists public.mission_cache (
  cache_key text primary key,
  topic_id text not null,
  template_type text not null check (template_type in ('matching', 'visual', 'read', 'audio')),
  vark_mode text not null check (vark_mode in ('V', 'A', 'R', 'K')),
  payload jsonb not null,
  source text not null,
  created_at timestamptz not null,
  expires_at timestamptz not null
);

create table if not exists public.chat_sessions (
  user_hash text primary key,
  state text not null default 'idle',
  quiz_answers jsonb not null default '[]'::jsonb,
  active_mission jsonb,
  updated_at timestamptz not null,
  expires_at timestamptz not null
);

create index if not exists idx_proofs_user_created on public.proofs (user_hash, created_at desc);
create index if not exists idx_proofs_expires on public.proofs (expires_at);
create index if not exists idx_users_expires on public.users (expires_at);
create index if not exists idx_roadmaps_user on public.roadmaps (user_hash);
create index if not exists idx_roadmaps_expires on public.roadmaps (expires_at);
create index if not exists idx_mission_cache_expires on public.mission_cache (expires_at);
create index if not exists idx_chat_sessions_expires on public.chat_sessions (expires_at);

alter table public.users enable row level security;
alter table public.proofs enable row level security;
alter table public.roadmaps enable row level security;
alter table public.mission_cache enable row level security;
alter table public.chat_sessions enable row level security;

revoke all on public.users, public.proofs, public.roadmaps, public.mission_cache, public.chat_sessions
  from anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.users, public.proofs, public.roadmaps, public.mission_cache, public.chat_sessions
  to service_role;

-- Make the new tables visible to the API right away.
notify pgrst, 'reload schema';
