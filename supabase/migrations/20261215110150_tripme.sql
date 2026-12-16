create table public.trips (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<1500000),
 version integer not null default 1,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(id,owner_id)
);
create index trips_owner on public.trips(owner_id);
create table public.members (
 trip_id uuid not null,owner_id uuid not null default auth.uid(),user_id uuid not null references auth.users on delete cascade,
 role text not null check(role in ('viewer','editor')),created_at timestamptz default now(),
 primary key(trip_id,user_id),foreign key(trip_id,owner_id) references public.trips(id,owner_id) on delete cascade,
 check(user_id<>owner_id)
);
create index members_user on public.members(user_id);
create index members_owner on public.members(owner_id);
create table public.feedback(id uuid primary key default gen_random_uuid(),user_id uuid not null default auth.uid() references auth.users on delete cascade,body text not null check(length(body) between 1 and 1500),created_at timestamptz default now());
create index feedback_user on public.feedback(user_id);
alter table public.trips enable row level security;
alter table public.members enable row level security;
alter table public.feedback enable row level security;
revoke all on public.trips,public.members,public.feedback from anon,authenticated;
grant select,delete,insert(id,payload),update(payload) on public.trips to authenticated;
grant select,delete,insert(trip_id,user_id,role) on public.members to authenticated;
grant select,insert(body),delete on public.feedback to authenticated;
create policy members_read on public.members for select to authenticated using (owner_id=(select auth.uid()) or user_id=(select auth.uid()));
create policy members_add on public.members for insert to authenticated with check (owner_id=(select auth.uid()));
create policy members_remove on public.members for delete to authenticated using(owner_id=(select auth.uid()) or user_id=(select auth.uid()));
create policy read_trip on public.trips for select to authenticated using(owner_id=(select auth.uid()) or id in(select trip_id from public.members where user_id=(select auth.uid())));
create policy write_trip on public.trips for insert to authenticated with check(owner_id=(select auth.uid()));
create policy edit_trip on public.trips for update to authenticated using(owner_id=(select auth.uid()) or id in(select trip_id from public.members where user_id=(select auth.uid()) and role='editor')) with check(owner_id=(select auth.uid()) or id in(select trip_id from public.members where user_id=(select auth.uid()) and role='editor'));
create policy delete_trip on public.trips for delete to authenticated using(owner_id=(select auth.uid()));
create policy send_feedback on public.feedback for insert to authenticated with check(user_id=(select auth.uid()));
create policy review_feedback on public.feedback for select to authenticated using((select auth.jwt()->'app_metadata'->>'role')='admin');
create policy close_feedback on public.feedback for delete to authenticated using((select auth.jwt()->'app_metadata'->>'role')='admin');
create function public.revise() returns trigger language plpgsql security invoker set search_path='' as $$
begin new.version=old.version+1;new.updated_at=now();return new;end $$;
create trigger revision before update on public.trips for each row execute function public.revise();
alter publication supabase_realtime add table public.trips;
