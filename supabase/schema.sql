-- Ad Launcher database schema. Run once in Supabase: SQL Editor -> New query -> paste -> Run.
create extension if not exists pgcrypto;

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  ad_account_id text,
  ad_account_name text,
  currency text,
  page_id text,
  page_name text,
  ig_user_id text,
  ig_username text,
  pixel_id text,
  drive_folder_id text,
  drive_folder_name text,
  defaults jsonb not null default '{}'::jsonb,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists copy_sets (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete cascade,
  name text not null,
  bodies text[] not null default '{}',
  titles text[] not null default '{}',
  descriptions text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists batches (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references clients(id) on delete set null,
  name text not null,
  status text not null default 'draft', -- draft | scheduled | launching | done | partial | failed
  config jsonb not null default '{}'::jsonb,
  assets jsonb not null default '{}'::jsonb,
  scheduled_at timestamptz,
  go_live_at timestamptz,
  went_live boolean not null default false,
  share_token text unique,
  lock_until timestamptz,
  launched_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists batches_client_idx on batches(client_id, created_at desc);

create table if not exists batch_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references batches(id) on delete cascade,
  idx int not null,
  group_key text not null,
  adset_id text not null,
  adset_name text,
  ad_name text not null,
  status text not null default 'pending', -- pending | done | error
  creative_id text,
  ad_id text,
  error text,
  updated_at timestamptz not null default now()
);
create index if not exists batch_items_batch_idx on batch_items(batch_id, idx);

create table if not exists logs (
  id bigint generated always as identity primary key,
  batch_id uuid references batches(id) on delete cascade,
  level text not null default 'info',
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists logs_batch_idx on logs(batch_id, id);

create table if not exists rules (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  name text not null,
  enabled boolean not null default true,
  config jsonb not null,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists rule_runs (
  id bigint generated always as identity primary key,
  rule_id uuid references rules(id) on delete cascade,
  ad_id text,
  ad_name text,
  action text,
  detail text,
  created_at timestamptz not null default now()
);

-- Lock everything down: only the server (service role key) may read or write.
alter table settings enable row level security;
alter table clients enable row level security;
alter table copy_sets enable row level security;
alter table batches enable row level security;
alter table batch_items enable row level security;
alter table logs enable row level security;
alter table rules enable row level security;
alter table rule_runs enable row level security;

-- Let the app's server key (service_role) use these tables, even when
-- "Grant API access to new tables automatically" is switched off in Supabase.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
