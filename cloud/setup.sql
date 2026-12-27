-- À coller dans Supabase > SQL Editor > Run. Peut être relancé sans danger.

-- 1) L'espace de stockage : privé, 50 Mo maximum par fichier.
insert into storage.buckets (id, name, public, file_size_limit)
values ('cloud', 'cloud', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

-- 2) Les quotas. Par défaut 100 Mo par compte ; cette table contient les exceptions.
create table if not exists public.cloud_quotas (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  max_bytes bigint not null
);
alter table public.cloud_quotas enable row level security;  -- aucune règle = personne n'y accède depuis le site
revoke all on public.cloud_quotas from anon, authenticated;

create schema if not exists cloud_private;
grant usage on schema cloud_private to authenticated;

create or replace function cloud_private.has_space() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select sum((o.metadata->>'size')::bigint)
                   from storage.objects o
                   where o.bucket_id = 'cloud'
                     and o.name like (select auth.uid())::text || '/%'), 0)
       < coalesce((select q.max_bytes from public.cloud_quotas q where q.user_id = (select auth.uid())),
                  100 * 1024 * 1024);
$$;
revoke all on function cloud_private.has_space() from public;
grant execute on function cloud_private.has_space() to authenticated;

-- 3) Les règles de sécurité : chacun n'accède qu'au dossier qui porte son identifiant.
drop policy if exists "cloud lire" on storage.objects;
create policy "cloud lire" on storage.objects for select to authenticated
  using (bucket_id = 'cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "cloud ajouter" on storage.objects;
create policy "cloud ajouter" on storage.objects for insert to authenticated
  with check (bucket_id = 'cloud' and (storage.foldername(name))[1] = (select auth.uid())::text
              and (select cloud_private.has_space()));

drop policy if exists "cloud modifier" on storage.objects;
create policy "cloud modifier" on storage.objects for update to authenticated
  using (bucket_id = 'cloud' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "cloud supprimer" on storage.objects;
create policy "cloud supprimer" on storage.objects for delete to authenticated
  using (bucket_id = 'cloud' and (storage.foldername(name))[1] = (select auth.uid())::text);
