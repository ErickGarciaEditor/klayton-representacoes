import { supabase } from '../lib/supabase'
import type { SaleUnit } from '../types/catalog'

export const ADMIN_PRODUCTS_PAGE_SIZE = 50

export type AdminProductStatus =
  | 'all'
  | 'published'
  | 'draft'
  | 'archived'

interface RelatedName {
  name: string
}

interface AdminProductDatabaseRow {
  id: string
  name: string
  sku: string | null
  sale_unit: SaleUnit
  price_mode: 'visible' | 'on_request'
  price_in_cents: number | null
  available: boolean
  published: boolean
  featured: boolean
  is_new: boolean
  archived_at: string | null
  brand: RelatedName | RelatedName[] | null
  category: RelatedName | RelatedName[] | null
  images: { storage_path: string; sort_order: number }[] | null
}

export interface AdminProductListItem {
  id: string
  name: string
  sku: string | null
  brand: string
  category: string
  saleUnit: SaleUnit
  priceMode: 'visible' | 'on_request'
  priceInCents: number | null
  available: boolean
  published: boolean
  featured: boolean
  isNew: boolean
  archivedAt: string | null
  imageUrl: string | null
}

interface GetAdminProductsParams {
  page: number
  search: string
  status: AdminProductStatus
}

export interface AdminProductsResult {
  products: AdminProductListItem[]
  total: number
  totalPages: number
}

function getRelatedName(
  relation: RelatedName | RelatedName[] | null,
): string {
  if (!relation) {
    return 'Não informada'
  }

  if (Array.isArray(relation)) {
    return relation[0]?.name ?? 'Não informada'
  }

  return relation.name
}

function sanitizeSearch(value: string): string {
  return value
    .replace(/[,%()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function getAdminProducts({
  page,
  search,
  status,
}: GetAdminProductsParams): Promise<AdminProductsResult> {
  const safePage = Math.max(page, 1)
  const from = (safePage - 1) * ADMIN_PRODUCTS_PAGE_SIZE
  const to = from + ADMIN_PRODUCTS_PAGE_SIZE - 1

  let query = supabase
    .from('products')
    .select(
      `
        id,
        name,
        sku,
        sale_unit,
        price_mode,
        price_in_cents,
        available,
        published,
        featured,
        is_new,
        archived_at,
        brand:brands(name),
        category:categories(name),
        images:product_images(storage_path, sort_order)
      `,
      {
        count: 'exact',
      },
    )

  if (status === 'archived') {
    query = query.not('archived_at', 'is', null)
  } else {
    query = query.is('archived_at', null)

    if (status === 'published') {
      query = query.eq('published', true)
    }

    if (status === 'draft') {
      query = query.eq('published', false)
    }
  }

  const normalizedSearch = sanitizeSearch(search)

  if (normalizedSearch) {
    query = query.or(
      `name.ilike.%${normalizedSearch}%,sku.ilike.%${normalizedSearch}%`,
    )
  }

  const { data, count, error } = await query
    .order('category(name)', { ascending: true, nullsFirst: false })
    .order('brand(name)', { ascending: true, nullsFirst: false })
    .order('name', { ascending: true, nullsFirst: false })
    .order('sku', { ascending: true, nullsFirst: false })
    .range(from, to)

  if (error) {
    throw new Error(
      `Não foi possível carregar os produtos: ${error.message}`,
    )
  }

  const rows = (data ?? []) as AdminProductDatabaseRow[]
  const total = count ?? 0

  return {
    products: rows.map((row) => ({
      id: row.id,
      name: row.name,
      sku: row.sku,
      brand: getRelatedName(row.brand),
      category: getRelatedName(row.category),
      saleUnit: row.sale_unit,
      priceMode: row.price_mode,
      priceInCents: row.price_in_cents,
      available: row.available,
      published: row.published,
      featured: row.featured,
      isNew: row.is_new,
      archivedAt: row.archived_at,
      imageUrl: row.images?.length
        ? supabase.storage
            .from('product-images')
            .getPublicUrl(
              [...row.images].sort(
                (first, second) =>
                  first.sort_order - second.sort_order,
              )[0].storage_path,
            ).data.publicUrl
        : null,
    })),
    total,
    totalPages: Math.max(
      Math.ceil(total / ADMIN_PRODUCTS_PAGE_SIZE),
      1,
    ),
  }
}

export async function setAdminProductPublished(
  productId: string,
  published: boolean,
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({ published })
    .eq('id', productId)

  if (error) {
    throw new Error(
      `Não foi possível alterar a publicação: ${error.message}`,
    )
  }
}


export interface AdminSelectOption {
  id: string
  name: string
}

export interface CreatedAdminBrand extends AdminSelectOption {
  created: boolean
}

function normalizeBrandName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').slice(0, 120)
}

function normalizeBrandComparison(value: string): string {
  return normalizeBrandName(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
}

export async function createAdminBrand(
  nameInput: string,
): Promise<CreatedAdminBrand> {
  const name = normalizeBrandName(nameInput)

  if (name.length < 2) {
    throw new Error('Informe um nome de marca com pelo menos 2 caracteres.')
  }

  const { data: existingBrands, error: searchError } = await supabase
    .from('brands')
    .select('id, name, active')
    .limit(2000)

  if (searchError) {
    throw new Error(`Não foi possível verificar as marcas: ${searchError.message}`)
  }

  const comparisonName = normalizeBrandComparison(name)
  const existingBrand = existingBrands?.find(
    (brand) => normalizeBrandComparison(brand.name) === comparisonName,
  )

  if (existingBrand) {
    if (!existingBrand.active) {
      throw new Error('Essa marca já existe, mas está inativa. Reative-a antes de utilizá-la.')
    }

    return {
      id: existingBrand.id,
      name: existingBrand.name,
      created: false,
    }
  }

  const slugBase = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)

  const slug = `${slugBase || 'marca'}-${crypto.randomUUID().slice(0, 8)}`
  const { data, error } = await supabase
    .from('brands')
    .insert({ name, slug, active: true })
    .select('id, name')
    .single()

  if (error) {
    throw new Error(`Não foi possível criar a marca: ${error.message}`)
  }

  return { id: data.id, name: data.name, created: true }
}

export interface AdminProductFormData {
  id: string
  name: string
  sku: string
  variant: string
  brandId: string
  categoryId: string
  saleUnit: SaleUnit
  customSaleUnit: string
  unitsPerPackage: string
  minimumQuantity: string
  priceMode: 'visible' | 'on_request'
  priceInReais: string
  available: boolean
  published: boolean
  featured: boolean
  isNew: boolean
}

interface AdminProductEditDatabaseRow {
  id: string
  name: string
  sku: string | null
  variant: string | null
  brand_id: string | null
  category_id: string | null
  sale_unit: SaleUnit
  custom_sale_unit: string | null
  units_per_package: number | null
  minimum_quantity: number
  price_mode: 'visible' | 'on_request'
  price_in_cents: number | null
  available: boolean
  published: boolean
  featured: boolean
  is_new: boolean
}

function centsToReais(value: number | null): string {
  if (value === null) {
    return ''
  }

  return (value / 100).toFixed(2).replace('.', ',')
}

function reaisToCents(value: string): number | null {
  const input = value.trim().replace(/\s/g, '')

  if (!input) {
    return null
  }

  const normalizedValue = input.includes(',')
    ? input.replace(/\./g, '').replace(',', '.')
    : input
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalizedValue)

  if (!match) {
    throw new Error('Informe um preço válido.')
  }

  const reais = Number(match[1])
  const centavos = Number((match[2] ?? '').padEnd(2, '0'))
  const result = reais * 100 + centavos

  if (!Number.isSafeInteger(result)) {
    throw new Error('O preço informado é muito alto.')
  }

  return result
}

function optionalPositiveInteger(
  value: string,
  label: string,
): number | null {
  const normalizedValue = value.trim()

  if (!normalizedValue) {
    return null
  }

  const parsedValue = Number(normalizedValue)

  if (
    !Number.isInteger(parsedValue) ||
    parsedValue <= 0
  ) {
    throw new Error(`${label} deve ser um número inteiro maior que zero.`)
  }

  return parsedValue
}

export async function getAdminProductById(
  productId: string,
): Promise<AdminProductFormData> {
  const { data, error } = await supabase
    .from('products')
    .select(`
      id,
      name,
      sku,
      variant,
      brand_id,
      category_id,
      sale_unit,
      custom_sale_unit,
      units_per_package,
      minimum_quantity,
      price_mode,
      price_in_cents,
      available,
      published,
      featured,
      is_new
    `)
    .eq('id', productId)
    .maybeSingle()

  if (error) {
    throw new Error(
      `Não foi possível carregar o produto: ${error.message}`,
    )
  }

  if (!data) {
    throw new Error('Produto não encontrado.')
  }

  const product = data as AdminProductEditDatabaseRow

  return {
    id: product.id,
    name: product.name,
    sku: product.sku ?? '',
    variant: product.variant ?? '',
    brandId: product.brand_id ?? '',
    categoryId: product.category_id ?? '',
    saleUnit: product.sale_unit,
    customSaleUnit: product.custom_sale_unit ?? '',
    unitsPerPackage:
      product.units_per_package?.toString() ?? '',
    minimumQuantity:
      product.minimum_quantity.toString(),
    priceMode: product.price_mode,
    priceInReais: centsToReais(product.price_in_cents),
    available: product.available,
    published: product.published,
    featured: product.featured,
    isNew: product.is_new,
  }
}

export async function getAdminProductOptions(): Promise<{
  brands: AdminSelectOption[]
  categories: AdminSelectOption[]
}> {
  const [brandsResult, categoriesResult] = await Promise.all([
    supabase
      .from('brands')
      .select('id, name')
      .eq('active', true)
      .order('name'),
    supabase
      .from('categories')
      .select('id, name')
      .eq('active', true)
      .order('name'),
  ])

  if (brandsResult.error) {
    throw new Error(
      `Não foi possível carregar as marcas: ${brandsResult.error.message}`,
    )
  }

  if (categoriesResult.error) {
    throw new Error(
      `Não foi possível carregar as categorias: ${categoriesResult.error.message}`,
    )
  }

  return {
    brands: brandsResult.data ?? [],
    categories: categoriesResult.data ?? [],
  }
}

export async function updateAdminProduct(
  product: AdminProductFormData,
): Promise<void> {
  const name = product.name.trim()

  if (!name) {
    throw new Error('O nome do produto é obrigatório.')
  }

  if (
    product.saleUnit === 'other' &&
    !product.customSaleUnit.trim()
  ) {
    throw new Error(
      'Informe a forma de venda personalizada.',
    )
  }

  const minimumQuantity =
    optionalPositiveInteger(
      product.minimumQuantity,
      'A quantidade mínima',
    ) ?? 1

  const unitsPerPackage = optionalPositiveInteger(
    product.unitsPerPackage,
    'O conteúdo da embalagem',
  )

  const priceInCents =
    product.priceMode === 'visible'
      ? reaisToCents(product.priceInReais)
      : null

  if (
    product.priceMode === 'visible' &&
    priceInCents === null
  ) {
    throw new Error(
      'Informe o preço quando o modo visível estiver selecionado.',
    )
  }

  const { error } = await supabase
    .from('products')
    .update({
      name,
      sku: product.sku.trim() || null,
      variant: product.variant.trim() || null,
      brand_id: product.brandId || null,
      category_id: product.categoryId || null,
      sale_unit: product.saleUnit,
      custom_sale_unit:
        product.saleUnit === 'other'
          ? product.customSaleUnit.trim()
          : null,
      units_per_package: unitsPerPackage,
      minimum_quantity: minimumQuantity,
      price_mode: product.priceMode,
      price_in_cents: priceInCents,
      available: product.available,
      published: product.published,
      featured: product.featured,
      is_new: product.isNew,
    })
    .eq('id', product.id)

  if (error) {
    throw new Error(
      `Não foi possível salvar o produto: ${error.message}`,
    )
  }
}

export function getEmptyAdminProductForm():
AdminProductFormData {
  return {
    id: '',
    name: '',
    sku: '',
    variant: '',
    brandId: '',
    categoryId: '',
    saleUnit: 'unit',
    customSaleUnit: '',
    unitsPerPackage: '',
    minimumQuantity: '1',
    priceMode: 'on_request',
    priceInReais: '',
    available: true,
    published: false,
    featured: false,
    isNew: false,
  }
}

function createProductSlug(name: string): string {
  const normalizedName = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)

  const suffix = crypto
    .randomUUID()
    .replace(/-/g, '')
    .slice(0, 10)

  return `${normalizedName || 'produto'}-${suffix}`
}

export async function createAdminProduct(
  product: AdminProductFormData,
): Promise<string> {
  const name = product.name.trim()

  if (!name) {
    throw new Error('O nome do produto é obrigatório.')
  }

  if (
    product.saleUnit === 'other' &&
    !product.customSaleUnit.trim()
  ) {
    throw new Error(
      'Informe a forma de venda personalizada.',
    )
  }

  const minimumQuantity =
    optionalPositiveInteger(
      product.minimumQuantity,
      'A quantidade mínima',
    ) ?? 1

  const unitsPerPackage = optionalPositiveInteger(
    product.unitsPerPackage,
    'O conteúdo da embalagem',
  )

  const priceInCents =
    product.priceMode === 'visible'
      ? reaisToCents(product.priceInReais)
      : null

  if (
    product.priceMode === 'visible' &&
    priceInCents === null
  ) {
    throw new Error(
      'Informe o preço quando o modo visível estiver selecionado.',
    )
  }

  const { data, error } = await supabase
    .from('products')
    .insert({
      name,
      slug: createProductSlug(name),
      sku: product.sku.trim() || null,
      variant: product.variant.trim() || null,
      brand_id: product.brandId || null,
      category_id: product.categoryId || null,
      sale_unit: product.saleUnit,
      custom_sale_unit:
        product.saleUnit === 'other'
          ? product.customSaleUnit.trim()
          : null,
      units_per_package: unitsPerPackage,
      minimum_quantity: minimumQuantity,
      price_mode: product.priceMode,
      price_in_cents: priceInCents,
      available: product.available,
      published: product.published,
      featured: product.featured,
      is_new: product.isNew,
      source_catalog: null,
      source_page: null,
      source_reference: null,
    })
    .select('id')
    .single()

  if (error) {
    throw new Error(
      `Não foi possível cadastrar o produto: ${error.message}`,
    )
  }

  return data.id
}


export async function archiveAdminProduct(
  productId: string,
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({
      archived_at: new Date().toISOString(),
      published: false,
      available: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', productId)

  if (error) {
    throw new Error(
      `Não foi possível arquivar o produto: ${error.message}`,
    )
  }
}

export async function restoreAdminProduct(
  productId: string,
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({
      archived_at: null,
      published: false,
      available: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', productId)

  if (error) {
    throw new Error(
      `Não foi possível restaurar o produto: ${error.message}`,
    )
  }
}

export async function setAdminProductsPublished(
  productIds: string[],
  published: boolean,
): Promise<void> {
  const uniqueProductIds = [...new Set(productIds)]

  if (uniqueProductIds.length === 0) {
    return
  }

  const { error } = await supabase
    .from('products')
    .update({
      published,
    })
    .in('id', uniqueProductIds)
    .is('archived_at', null)

  if (error) {
    throw new Error(
      `Não foi possível alterar os produtos selecionados: ${error.message}`,
    )
  }
}
