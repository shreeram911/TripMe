-- Optional per-user research history and a bounded spatial lookup using grid cells.
create table public.research_jobs (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null default auth.uid() references auth.users on delete cascade,
 created_at timestamptz not null default now(),
 query jsonb not null,
 result jsonb,
 status text not null check (status in ('pending','complete','failed'))
);
alter table public.research_jobs enable row level security;
create policy own_jobs on public.research_jobs for all to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
grant select, insert, update, delete on public.research_jobs to authenticated;
create table public.place_cells(
 lat_cell int not null, lon_cell int not null,
 expires_at timestamptz not null, places jsonb not null,
 primary key(lat_cell,lon_cell)
);
alter table public.place_cells enable row level security;
revoke all on public.place_cells from public, anon, authenticated;
create index place_cell_expiry on public.place_cells(expires_at);

do $$ begin
if exists(select from pg_roles where rolname='service_role') then
 grant select, insert, update, delete on public.place_cells to service_role;
end if;
end $$;
