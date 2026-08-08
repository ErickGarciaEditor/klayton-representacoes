begin;

alter table public.site_banners
  add column if not exists headline text not null default '',
  add column if not exists priority integer not null default 0
    check (priority between 0 and 100);

alter table public.site_page_versions
  add column if not exists summary text not null default 'Versão preservada';

create or replace function public.publish_site_page(target_page text)
returns void language plpgsql security invoker set search_path = public as $$
declare draft_config jsonb; current_config jsonb;
begin
  if not public.is_admin() then raise exception 'Acesso administrativo necessário'; end if;
  if target_page not in ('home', 'catalog') then raise exception 'Página inválida'; end if;
  select config into draft_config from public.site_page_configs where page = target_page and status = 'draft';
  if draft_config is null or jsonb_typeof(draft_config) <> 'object' or draft_config->>'page' <> target_page then
    raise exception 'Rascunho inválido';
  end if;
  select config into current_config from public.site_page_configs where page = target_page and status = 'published';
  if current_config is not null then
    insert into public.site_page_versions(page, config, source, summary, created_by)
    values (target_page, current_config, 'publish', 'Versão anterior preservada antes da publicação', auth.uid());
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
    insert into public.site_page_versions(page, config, source, summary, created_by)
    values (version_page, current_config, 'rollback', 'Versão substituída por uma restauração', auth.uid());
  end if;
  insert into public.site_page_configs(page, status, config, updated_by)
  values (version_page, 'published', version_config, auth.uid())
  on conflict (page, status) do update set config = excluded.config, updated_by = auth.uid(), updated_at = now();
end; $$;

commit;
