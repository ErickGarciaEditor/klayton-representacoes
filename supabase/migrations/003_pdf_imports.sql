-- Klayton Representações
-- Migration 003: importação de catálogos em PDF

begin;

do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'import_batch_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.import_batch_status as enum (
      'received',
      'processing',
      'ready_for_review',
      'completed',
      'error'
    );
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_type
    where typname = 'import_item_status'
      and typnamespace = 'public'::regnamespace
  ) then
    create type public.import_item_status as enum (
      'pending',
      'new',
      'possible_update',
      'duplicate',
      'needs_review',
      'approved',
      'ignored',
      'error'
    );
  end if;
end;
$$;

create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),

  file_name text not null,
  storage_path text not null unique,
  file_size_bytes bigint not null
    check (file_size_bytes > 0),
  mime_type text not null
    check (mime_type = 'application/pdf'),

  supplier_name text not null default 'Santos Distribuidora',
  status public.import_batch_status not null default 'received',

  total_pages integer
    check (total_pages is null or total_pages > 0),
  total_items integer not null default 0
    check (total_items >= 0),
  new_items integer not null default 0
    check (new_items >= 0),
  possible_updates integer not null default 0
    check (possible_updates >= 0),
  duplicate_items integer not null default 0
    check (duplicate_items >= 0),
  review_items integer not null default 0
    check (review_items >= 0),
  error_items integer not null default 0
    check (error_items >= 0),

  processing_message text,
  error_message text,

  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  processing_started_at timestamptz,
  processing_finished_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists import_batches_status_created_idx
  on public.import_batches (status, created_at desc);

create index if not exists import_batches_created_by_idx
  on public.import_batches (created_by, created_at desc);

create table if not exists public.import_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null
    references public.import_batches(id)
    on delete cascade,

  source_page integer
    check (source_page is null or source_page > 0),
  source_position integer
    check (source_position is null or source_position >= 0),

  raw_text text,
  raw_data jsonb not null default '{}'::jsonb,

  extracted_name text,
  extracted_sku text,
  extracted_brand text,
  extracted_category text,
  extracted_variant text,
  extracted_sale_unit text,
  extracted_units_per_package integer
    check (
      extracted_units_per_package is null
      or extracted_units_per_package > 0
    ),
  extracted_price_in_cents integer
    check (
      extracted_price_in_cents is null
      or extracted_price_in_cents >= 0
    ),

  matched_product_id uuid
    references public.products(id)
    on delete set null,

  status public.import_item_status not null default 'pending',
  confidence numeric(5, 4)
    check (
      confidence is null
      or (confidence >= 0 and confidence <= 1)
    ),

  review_notes text,
  error_message text,

  approved_product_id uuid
    references public.products(id)
    on delete set null,
  reviewed_by uuid
    references auth.users(id)
    on delete set null,
  reviewed_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists import_items_batch_status_idx
  on public.import_items (batch_id, status);

create index if not exists import_items_sku_idx
  on public.import_items (extracted_sku)
  where extracted_sku is not null;

create index if not exists import_items_matched_product_idx
  on public.import_items (matched_product_id)
  where matched_product_id is not null;

drop trigger if exists import_batches_set_updated_at
  on public.import_batches;

create trigger import_batches_set_updated_at
before update on public.import_batches
for each row
execute function public.set_updated_at();

drop trigger if exists import_items_set_updated_at
  on public.import_items;

create trigger import_items_set_updated_at
before update on public.import_items
for each row
execute function public.set_updated_at();

alter table public.import_batches enable row level security;
alter table public.import_items enable row level security;

drop policy if exists "admins_manage_import_batches"
  on public.import_batches;

create policy "admins_manage_import_batches"
on public.import_batches
for all
to authenticated
using ((select public.is_admin()))
with check (
  (select public.is_admin())
  and created_by = (select auth.uid())
);

drop policy if exists "admins_manage_import_items"
  on public.import_items;

create policy "admins_manage_import_items"
on public.import_items
for all
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

revoke all on public.import_batches from anon;
revoke all on public.import_items from anon;

grant select, insert, update, delete
on public.import_batches
to authenticated;

grant select, insert, update, delete
on public.import_items
to authenticated;

-- Bucket privado para PDFs.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'catalog-imports',
  'catalog-imports',
  false,
  52428800,
  array['application/pdf']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins_upload_catalog_pdfs"
  on storage.objects;

create policy "admins_upload_catalog_pdfs"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'catalog-imports'
  and (select public.is_admin())
);

drop policy if exists "admins_read_catalog_pdfs"
  on storage.objects;

create policy "admins_read_catalog_pdfs"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'catalog-imports'
  and (select public.is_admin())
);

drop policy if exists "admins_update_catalog_pdfs"
  on storage.objects;

create policy "admins_update_catalog_pdfs"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'catalog-imports'
  and (select public.is_admin())
)
with check (
  bucket_id = 'catalog-imports'
  and (select public.is_admin())
);

drop policy if exists "admins_delete_catalog_pdfs"
  on storage.objects;

create policy "admins_delete_catalog_pdfs"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'catalog-imports'
  and (select public.is_admin())
);

commit;
