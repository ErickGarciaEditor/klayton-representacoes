-- Klayton Representações
-- Migration 006: Storage e permissões das imagens dos produtos

begin;

-- =========================================================
-- 1. BUCKET PÚBLICO PARA IMAGENS DO CATÁLOGO
-- =========================================================

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array[
    'image/jpeg',
    'image/png',
    'image/webp'
  ]
)
on conflict (id) do update
set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- =========================================================
-- 2. SEGURANÇA DA TABELA PRODUCT_IMAGES
-- =========================================================

alter table public.product_images
enable row level security;

grant select
on table public.product_images
to anon, authenticated;

grant insert, update, delete
on table public.product_images
to authenticated;

drop policy if exists
  "Public can view published product images"
on public.product_images;

create policy
  "Public can view published product images"
on public.product_images
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.products
    where products.id = product_images.product_id
      and products.published = true
      and products.available = true
      and products.archived_at is null
  )
  or exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can insert product images"
on public.product_images;

create policy
  "Admins can insert product images"
on public.product_images
for insert
to authenticated
with check (
  exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can update product images"
on public.product_images;

create policy
  "Admins can update product images"
on public.product_images
for update
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
)
with check (
  exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can delete product images"
on public.product_images;

create policy
  "Admins can delete product images"
on public.product_images
for delete
to authenticated
using (
  exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

-- =========================================================
-- 3. SEGURANÇA DOS ARQUIVOS NO STORAGE
-- =========================================================

drop policy if exists
  "Admins can view product image objects"
on storage.objects;

create policy
  "Admins can view product image objects"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'product-images'
  and exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can upload product image objects"
on storage.objects;

create policy
  "Admins can upload product image objects"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'product-images'
  and exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can update product image objects"
on storage.objects;

create policy
  "Admins can update product image objects"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'product-images'
  and exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
)
with check (
  bucket_id = 'product-images'
  and exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

drop policy if exists
  "Admins can delete product image objects"
on storage.objects;

create policy
  "Admins can delete product image objects"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'product-images'
  and exists (
    select 1
    from public.admin_users
    where admin_users.user_id = (
      select auth.uid()
    )
  )
);

commit;
