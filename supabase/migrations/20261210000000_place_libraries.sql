create table public.place_libraries (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision integer not null default 1 check (revision > 0),
  places jsonb not null default '[]' check (jsonb_typeof(places) = 'array')
);

alter table public.place_libraries enable row level security;

revoke all on public.place_libraries from public, anon, authenticated;
grant select, insert, update on public.place_libraries to authenticated;

create policy "Read own places"
  on public.place_libraries for select to authenticated
  using ((select auth.uid()) = owner);

create policy "Create own places"
  on public.place_libraries for insert to authenticated
  with check ((select auth.uid()) = owner);

create policy "Update own places"
  on public.place_libraries for update to authenticated
  using ((select auth.uid()) = owner)
  with check ((select auth.uid()) = owner);
