-- Klayton Representações
-- Migration 011: hardening incremental da autorização administrativa

begin;

create schema if not exists security;

revoke all on schema security from public;
revoke all on schema security from anon;
revoke all on schema security from authenticated;

create or replace function security.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function security.is_admin() from public;
revoke all on function security.is_admin() from anon;
revoke all on function security.is_admin() from authenticated;

-- As policies são avaliadas nos papéis da requisição. Eles recebem somente o
-- USAGE do schema e o EXECUTE desta função específica; o schema não é exposto
-- pela Data API e nenhum outro objeto privado é acessível.
grant usage on schema security to anon, authenticated;
grant execute on function security.is_admin() to anon, authenticated;

-- Policies administrativas centrais.
drop policy if exists "admins_manage_brands" on public.brands;
create policy "admins_manage_brands" on public.brands
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_catalog_import" on public.catalog_import;
create policy "admins_manage_catalog_import" on public.catalog_import
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_categories" on public.categories;
create policy "admins_manage_categories" on public.categories
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_import_batches" on public.import_batches;
create policy "admins_manage_import_batches" on public.import_batches
as permissive for all to authenticated
using ((select security.is_admin()))
with check (
  (select security.is_admin())
  and created_by = (select auth.uid())
);

drop policy if exists "admins_manage_import_items" on public.import_items;
create policy "admins_manage_import_items" on public.import_items
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_order_items" on public.order_items;
create policy "admins_manage_order_items" on public.order_items
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_orders" on public.orders;
create policy "admins_manage_orders" on public.orders
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_product_images" on public.product_images;
create policy "admins_manage_product_images" on public.product_images
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "admins_manage_products" on public.products;
create policy "admins_manage_products" on public.products
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

-- Policies do editor do site.
drop policy if exists "admins_manage_site_banners" on public.site_banners;
create policy "admins_manage_site_banners" on public.site_banners
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "public_reads_active_site_banners" on public.site_banners;
create policy "public_reads_active_site_banners" on public.site_banners
as permissive for select to anon, authenticated
using (
  (
    active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  )
  or (select security.is_admin())
);

drop policy if exists "admins_manage_site_configs" on public.site_page_configs;
create policy "admins_manage_site_configs" on public.site_page_configs
as permissive for all to authenticated
using ((select security.is_admin()))
with check ((select security.is_admin()));

drop policy if exists "public_reads_published_site_configs" on public.site_page_configs;
create policy "public_reads_published_site_configs" on public.site_page_configs
as permissive for select to anon, authenticated
using (status = 'published' or (select security.is_admin()));

drop policy if exists "admins_create_site_versions" on public.site_page_versions;
create policy "admins_create_site_versions" on public.site_page_versions
as permissive for insert to authenticated
with check ((select security.is_admin()));

drop policy if exists "admins_read_site_versions" on public.site_page_versions;
create policy "admins_read_site_versions" on public.site_page_versions
as permissive for select to authenticated
using ((select security.is_admin()));

-- Policies dos PDFs no Storage.
drop policy if exists "admins_delete_catalog_pdfs" on storage.objects;
create policy "admins_delete_catalog_pdfs" on storage.objects
as permissive for delete to authenticated
using (
  bucket_id = 'catalog-imports'
  and (select security.is_admin())
);

drop policy if exists "admins_read_catalog_pdfs" on storage.objects;
create policy "admins_read_catalog_pdfs" on storage.objects
as permissive for select to authenticated
using (
  bucket_id = 'catalog-imports'
  and (select security.is_admin())
);

drop policy if exists "admins_update_catalog_pdfs" on storage.objects;
create policy "admins_update_catalog_pdfs" on storage.objects
as permissive for update to authenticated
using (
  bucket_id = 'catalog-imports'
  and (select security.is_admin())
)
with check (
  bucket_id = 'catalog-imports'
  and (select security.is_admin())
);

drop policy if exists "admins_upload_catalog_pdfs" on storage.objects;
create policy "admins_upload_catalog_pdfs" on storage.objects
as permissive for insert to authenticated
with check (
  bucket_id = 'catalog-imports'
  and (select security.is_admin())
);

-- Policies dos banners no Storage.
drop policy if exists "admins_delete_site_banners" on storage.objects;
create policy "admins_delete_site_banners" on storage.objects
as permissive for delete to authenticated
using (
  bucket_id = 'site-banners'
  and (select security.is_admin())
);

drop policy if exists "admins_update_site_banners" on storage.objects;
create policy "admins_update_site_banners" on storage.objects
as permissive for update to authenticated
using (
  bucket_id = 'site-banners'
  and (select security.is_admin())
)
with check (
  bucket_id = 'site-banners'
  and (select security.is_admin())
);

drop policy if exists "admins_upload_site_banners" on storage.objects;
create policy "admins_upload_site_banners" on storage.objects
as permissive for insert to authenticated
with check (
  bucket_id = 'site-banners'
  and (select security.is_admin())
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Atualiza somente as três funções dependentes confirmadas no banco remoto,
-- sem reescrever sua lógica, atributos de segurança ou privilégios.
do $migration$
declare
  function_record record;
  function_definition text;
begin
  for function_record in
    select procedure.oid
    from pg_proc as procedure
    where procedure.prokind = 'f'
      and procedure.oid in (
        'public.promote_catalog_import()'::regprocedure,
        'public.publish_site_page(text)'::regprocedure,
        'public.restore_site_page_version(uuid)'::regprocedure
      )
  loop
    function_definition := replace(
      pg_get_functiondef(function_record.oid),
      'public.is_admin()',
      'security.is_admin()'
    );

    execute function_definition;
  end loop;
end;
$migration$;

-- Falha de forma atômica se alguma referência tiver escapado do escopo.
do $migration$
begin
  if exists (
    select 1
    from pg_policy as policy
    where coalesce(pg_get_expr(policy.polqual, policy.polrelid), '')
            like '%public.is_admin()%'
       or coalesce(pg_get_expr(policy.polwithcheck, policy.polrelid), '')
            like '%public.is_admin()%'
  ) then
    raise exception 'Ainda existem policies que dependem de public.is_admin()';
  end if;

  if exists (
    select 1
    from pg_proc as procedure
    where procedure.prokind = 'f'
      and procedure.oid in (
        'public.promote_catalog_import()'::regprocedure,
        'public.publish_site_page(text)'::regprocedure,
        'public.restore_site_page_version(uuid)'::regprocedure
      )
      and pg_get_functiondef(procedure.oid) like '%public.is_admin()%'
  ) then
    raise exception 'Ainda existem funções que dependem de public.is_admin()';
  end if;
end;
$migration$;

drop function public.is_admin();

-- O bucket permanece público; a leitura pública ocorre pela URL pública do
-- Storage, sem uma policy SELECT ampla em storage.objects.
drop policy if exists "public_reads_site_banners"
on storage.objects;

-- Garante explicitamente os contratos de EXECUTE sensíveis já existentes.
-- CREATE OR REPLACE preserva os grants de promote_catalog_import(), inclusive
-- o EXECUTE de authenticated, enquanto o corpo passa a validar security.is_admin().
revoke all on function public.submit_public_order(
  text,
  text,
  text,
  text,
  text,
  jsonb
) from public;
grant execute on function public.submit_public_order(
  text,
  text,
  text,
  text,
  text,
  jsonb
) to anon, authenticated;

revoke all on function public.record_order_history() from public;
revoke all on function public.record_order_history() from anon;
revoke all on function public.record_order_history() from authenticated;

commit;
