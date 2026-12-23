-- Run once in the Supabase SQL editor.
-- Only the server's service role may touch these tables. The browser never connects to Supabase.

create table if not exists public.guides (
  slug text primary key,
  body jsonb not null,
  reviewed boolean not null default false,
  checked_at timestamptz not null default now()
);

create table if not exists public.runs (
  id uuid primary key,
  kind text not null check (kind in ('run', 'write', 'resolve')),
  slug text,
  visitor text not null, -- keyed hash of the address, never the address itself
  status text not null default 'running' check (status in ('running', 'done', 'failed')),
  steps jsonb,
  cost_usd numeric,
  started_at timestamptz not null default now()
);
create index if not exists runs_recent on public.runs (kind, started_at desc);

alter table public.guides enable row level security;
alter table public.runs enable row level security;
-- No policies: with row-level security on, anon and authenticated get nothing.
revoke all on public.guides, public.runs from anon, authenticated;
grant select, insert, update, delete on public.guides, public.runs to service_role;

-- Checks every limit and records the use under one lock, so parallel requests cannot slip past.
create or replace function public.claim_use(
  p_id uuid, p_kind text, p_slug text, p_visitor text,
  p_per_day int, p_per_visitor int, p_at_once int
) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  day_start timestamptz := now() - interval '1 day';
  stale timestamptz := now() - interval '6 minutes';
begin
  perform pg_advisory_xact_lock(hashtext('pre-auth:' || p_kind));
  update public.runs set visitor = '' where visitor <> '' and started_at < now() - interval '2 days';

  if p_slug is not null and exists (
    select 1 from public.runs where kind = p_kind and slug = p_slug and status = 'running' and started_at > stale
  ) then return 'same'; end if;

  if (select count(*) from public.runs where kind = p_kind and visitor = p_visitor and started_at > day_start) >= p_per_visitor
    then return 'visitor'; end if;
  if (select count(*) from public.runs where kind = p_kind and started_at > day_start) >= p_per_day
    then return 'daily'; end if;
  if (select count(*) from public.runs where kind = p_kind and status = 'running' and started_at > stale) >= p_at_once
    then return 'busy'; end if;

  insert into public.runs (id, kind, slug, visitor) values (p_id, p_kind, p_slug, p_visitor);
  return 'ok';
end $$;

-- A live run can replace an unreviewed guide, never a reviewed one.
create or replace function public.save_guide(p_slug text, p_body jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.guides as g (slug, body, reviewed, checked_at)
  values (p_slug, p_body, false, now())
  on conflict (slug) do update set body = excluded.body, checked_at = excluded.checked_at
  where g.reviewed = false;
$$;

revoke all on function public.claim_use(uuid, text, text, text, int, int, int) from public, anon, authenticated;
revoke all on function public.save_guide(text, jsonb) from public, anon, authenticated;
grant execute on function public.claim_use(uuid, text, text, text, int, int, int) to service_role;
grant execute on function public.save_guide(text, jsonb) to service_role;
