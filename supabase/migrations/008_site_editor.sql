begin;

create table if not exists public.site_page_configs (
  id uuid primary key default gen_random_uuid(),
  page text not null check (page in ('home', 'catalog')),
  status text not null check (status in ('draft', 'published')),
  config jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (page, status)
);

create table if not exists public.site_page_versions (
  id uuid primary key default gen_random_uuid(),
  page text not null check (page in ('home', 'catalog')),
  config jsonb not null,
  source text not null check (source in ('publish', 'rollback')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.site_banners (
  id uuid primary key default gen_random_uuid(),
  internal_title text not null check (char_length(internal_title) between 2 and 120),
  desktop_storage_path text not null,
  mobile_storage_path text,
  alt_text text not null default '',
  body text not null default '',
  cta_label text not null default '',
  cta_url text not null default '',
  active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (
    cta_url = ''
    or (
      left(cta_url, 1) = '/'
      and left(cta_url, 2) <> '//'
      and cta_url ~ '^/[A-Za-z0-9/_?=&%.-]*$'
    )
  )
);

create index if not exists site_page_versions_page_created_idx
  on public.site_page_versions (page, created_at desc);

drop trigger if exists site_page_configs_set_updated_at on public.site_page_configs;
create trigger site_page_configs_set_updated_at before update on public.site_page_configs
for each row execute function public.set_updated_at();
drop trigger if exists site_banners_set_updated_at on public.site_banners;
create trigger site_banners_set_updated_at before update on public.site_banners
for each row execute function public.set_updated_at();

alter table public.site_page_configs enable row level security;
alter table public.site_page_versions enable row level security;
alter table public.site_banners enable row level security;

create policy "public_reads_published_site_configs" on public.site_page_configs
for select to anon, authenticated using (status = 'published' or (select public.is_admin()));
create policy "admins_manage_site_configs" on public.site_page_configs
for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins_read_site_versions" on public.site_page_versions
for select to authenticated using ((select public.is_admin()));
create policy "admins_create_site_versions" on public.site_page_versions
for insert to authenticated with check ((select public.is_admin()));
create policy "public_reads_active_site_banners" on public.site_banners
for select to anon, authenticated using (
  (active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()))
  or (select public.is_admin())
);
create policy "admins_manage_site_banners" on public.site_banners
for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

grant select on public.site_page_configs, public.site_banners to anon;
grant select, insert, update, delete on public.site_page_configs, public.site_banners to authenticated;
grant select, insert on public.site_page_versions to authenticated;

create or replace function public.publish_site_page(target_page text)
returns void language plpgsql security invoker set search_path = public as $$
declare draft_config jsonb; current_config jsonb;
begin
  if not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
  if target_page not in ('home', 'catalog') then raise exception 'Página inválida'; end if;
  select config into draft_config from public.site_page_configs where page = target_page and status = 'draft';
  if draft_config is null then raise exception 'Rascunho inexistente'; end if;
  select config into current_config from public.site_page_configs where page = target_page and status = 'published';
  if current_config is not null then
    insert into public.site_page_versions(page, config, source, created_by)
    values (target_page, current_config, 'publish', auth.uid());
  end if;
  insert into public.site_page_configs(page, status, config, updated_by)
  values (target_page, 'published', draft_config, auth.uid())
  on conflict (page, status) do update set config = excluded.config, updated_by = auth.uid(), updated_at = now();
end; $$;

create or replace function public.restore_site_page_version(version_id uuid)
returns void language plpgsql security invoker set search_path = public as $$
declare version_page text; version_config jsonb; current_config jsonb;
begin
  if not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
  select page, config into version_page, version_config from public.site_page_versions where id = version_id;
  if version_config is null then raise exception 'Versão inexistente'; end if;
  select config into current_config from public.site_page_configs where page = version_page and status = 'published';
  if current_config is not null then
    insert into public.site_page_versions(page, config, source, created_by)
    values (version_page, current_config, 'rollback', auth.uid());
  end if;
  insert into public.site_page_configs(page, status, config, updated_by)
  values (version_page, 'published', version_config, auth.uid())
  on conflict (page, status) do update set config = excluded.config, updated_by = auth.uid(), updated_at = now();
end; $$;

grant execute on function public.publish_site_page(text) to authenticated;
grant execute on function public.restore_site_page_version(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-banners', 'site-banners', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "public_reads_site_banners" on storage.objects for select to public using (bucket_id = 'site-banners');
create policy "admins_upload_site_banners" on storage.objects for insert to authenticated
with check (bucket_id = 'site-banners' and (select public.is_admin()) and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "admins_update_site_banners" on storage.objects for update to authenticated
using (bucket_id = 'site-banners' and (select public.is_admin())) with check (bucket_id = 'site-banners' and (select public.is_admin()));
create policy "admins_delete_site_banners" on storage.objects for delete to authenticated
using (bucket_id = 'site-banners' and (select public.is_admin()));

commit;
