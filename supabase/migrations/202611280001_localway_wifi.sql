begin;

create schema if not exists localway_private;
revoke all on schema localway_private from public, anon, authenticated;
grant usage on schema localway_private to anon, authenticated;

create table localway_private.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);
revoke all on localway_private.admin_users from public, anon, authenticated;

create table public.wifi_clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  ssid text not null check (octet_length(ssid) between 1 and 32),
  password text not null check (char_length(password) between 1 and 128),
  slug text not null unique check (
    char_length(slug) between 1 and 80 and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
  ),
  logo text check (
    char_length(logo) <= 200000 and
    logo ~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/]+={0,2}$'
  ),
  revision integer not null default 1,
  created_at timestamptz not null default now()
);

create function localway_private.advance_wifi_revision()
returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  return new;
end;
$$;

revoke all on function localway_private.advance_wifi_revision() from public, anon, authenticated;
create trigger wifi_revision before update on public.wifi_clients
  for each row execute function localway_private.advance_wifi_revision();

alter table public.wifi_clients enable row level security;
revoke all on public.wifi_clients from public, anon, authenticated;
grant select, delete on public.wifi_clients to authenticated;
grant insert (name, ssid, password, slug, logo) on public.wifi_clients to authenticated;
grant update (name, ssid, password, slug, logo) on public.wifi_clients to authenticated;

create function localway_private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from localway_private.admin_users where user_id = (select auth.uid())
  );
$$;

create function public.localway_is_admin()
returns boolean
language sql stable security invoker set search_path = ''
as $$ select localway_private.is_admin(); $$;

revoke all on function localway_private.is_admin() from public, anon, authenticated;
revoke all on function public.localway_is_admin() from public, anon, authenticated;
grant execute on function localway_private.is_admin() to authenticated;
grant execute on function public.localway_is_admin() to authenticated;

create policy wifi_admin_only on public.wifi_clients for all to authenticated
  using ((select localway_private.is_admin()))
  with check ((select localway_private.is_admin()));

-- Public lookup returns a single exact match and only guest-facing fields.
create function localway_private.guest_wifi(requested_slug text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'name', client.name,
    'ssid', client.ssid,
    'password', client.password,
    'logo', client.logo
  )
  from public.wifi_clients as client
  where client.slug = requested_slug;
$$;

create function public.localway_guest_wifi(requested_slug text)
returns jsonb
language sql stable security invoker set search_path = ''
as $$ select localway_private.guest_wifi(requested_slug); $$;

revoke all on function localway_private.guest_wifi(text) from public, anon, authenticated;
revoke all on function public.localway_guest_wifi(text) from public, anon, authenticated;
grant execute on function localway_private.guest_wifi(text) to anon, authenticated;
grant execute on function public.localway_guest_wifi(text) to anon, authenticated;

commit;
