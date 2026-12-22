-- Paste into Supabase > SQL Editor and run once, AFTER adding your own user under Authentication > Users.

do $$ begin
  if (select count(*) from auth.users) <> 1 then
    raise exception 'Prvo u Authentication > Users dodajte točno jednog korisnika (sebe), pa ponovno pokrenite.';
  end if;
end $$;
create table public.admins (user_id uuid primary key references auth.users (id) on delete cascade);
create table public.albums (
  id text primary key default encode(extensions.gen_random_bytes(12), 'hex'),
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
-- No policies on purpose: these tables are reachable only through the functions below.
alter table public.admins enable row level security;
alter table public.albums enable row level security;

insert into public.admins select id from auth.users;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/jpeg']);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Guests may only add new files, only to an existing album, and only while the free 1 GB is not used up.
create function public.can_upload(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select path ~ '^[a-f0-9]{24}/(thumb|view)/[a-f0-9]{32}\.jpg$'
    and exists (select 1 from public.albums where id = split_part(path, '/', 1))
    and (select coalesce(sum((metadata ->> 'size')::bigint), 0) < 950000000
         from storage.objects where bucket_id = 'photos');
$$;

create policy "guests add photos" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'photos' and public.can_upload(name));
create policy "organizer reads photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));
create policy "organizer deletes photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));

-- "view" is uploaded last, so a photo is listed only when it is complete.
-- p_after returns only newer photos, which keeps polling from eating the monthly traffic.
create function public.get_album(p_album text, p_after timestamptz default null) returns json
language sql stable security definer set search_path = '' as $$
  with photos as (
    select substr(name, 31, 32) as id, created_at
    from storage.objects
    where bucket_id = 'photos' and split_part(name, '/', 1) = p_album and split_part(name, '/', 2) = 'view'
  )
  select json_build_object(
    'name', a.name,
    'count', (select count(*) from photos),
    'last', (select max(created_at) from photos),
    'photos', (select coalesce(json_agg(id order by created_at desc, id), '[]')
               from photos where p_after is null or created_at > p_after)
  )
  from public.albums a where a.id = p_album;
$$;

create function public.list_albums() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Nemate pristup.'; end if;
  return (select coalesce(json_agg(json_build_object('id', a.id, 'name', a.name, 'count',
      (select count(*) from storage.objects o where o.bucket_id = 'photos'
        and split_part(o.name, '/', 1) = a.id and split_part(o.name, '/', 2) = 'view')
    ) order by a.created_at desc), '[]') from public.albums a);
end $$;

create function public.create_album(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise insufficient_privilege using message = 'Nemate pristup.'; end if;
  insert into public.albums (name) values (trim(p_name));
end $$;

revoke all on public.admins, public.albums from anon, authenticated;
revoke execute on function public.is_admin(), public.can_upload(text), public.get_album(text, timestamptz),
  public.list_albums(), public.create_album(text) from public, anon, authenticated;
grant execute on function public.can_upload(text), public.get_album(text, timestamptz) to anon, authenticated;
grant execute on function public.is_admin(), public.list_albums(), public.create_album(text) to authenticated;
