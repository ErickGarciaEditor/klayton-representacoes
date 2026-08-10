import { supabase } from '../lib/supabase'
import type { Product, SaleUnit } from '../types/catalog'
import { applyProductOrdering } from '../lib/productOrdering'

const PRODUCT_IMAGES_BUCKET = 'product-images'

export interface PublicCategory {
  id: string
  name: string
  slug: string
  sort_order: number
}

export interface PublicBrand {
  id: string
  name: string
}

interface RelatedName {
  name: string
}

interface RelatedCategory extends RelatedName {
  slug: string
}

interface RelatedBrand {
  id: string
  name: string
}

interface ProductBrandDatabaseRow {
  brand: RelatedBrand | RelatedBrand[] | null
}

interface ProductImageRelation {
  storage_path: string
  sort_order: number
}

interface ProductDatabaseRow {
  id: string
  name: string
  slug: string
  sku: string | null
  variant: string | null
  short_description: string | null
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
  brand: RelatedName | RelatedName[] | null
  category: RelatedCategory | RelatedCategory[] | null
  images:
    | ProductImageRelation[]
    | ProductImageRelation
    | null
}

export const PUBLIC_PRODUCTS_PAGE_SIZE = 24

export interface PublicProductsFilters {
  page: number
  search: string
  categoryId: string
  brandId: string
  saleUnit: 'all' | SaleUnit
}

export interface PublicProductsResult {
  products: Product[]
  total: number
  totalPages: number
  currentPage: number
}

let publicCategoriesRequest: Promise<PublicCategory[]> | null = null
let publicBrandsRequest: Promise<PublicBrand[]> | null = null
const publicCategoryBrandsRequests = new Map<string, Promise<PublicBrand[]>>()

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

function getRelatedCategorySlug(
  relation: RelatedCategory | RelatedCategory[] | null,
): string | undefined {
  if (!relation) return undefined
  return Array.isArray(relation)
    ? relation[0]?.slug
    : relation.slug
}

function getProductImageUrl(
  relation:
    | ProductImageRelation[]
    | ProductImageRelation
    | null,
): string | undefined {
  if (!relation) {
    return undefined
  }

  const images = Array.isArray(relation)
    ? [...relation]
    : [relation]

  const primaryImage = images
    .filter((image) => Boolean(image.storage_path))
    .sort(
      (firstImage, secondImage) =>
        firstImage.sort_order - secondImage.sort_order,
    )[0]

  if (!primaryImage) {
    return undefined
  }

  const { data } = supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(primaryImage.storage_path)

  return data.publicUrl
}

function mapProduct(row: ProductDatabaseRow): Product {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    sku: row.sku ?? undefined,
    variant: row.variant ?? undefined,
    brand: getRelatedName(row.brand),
    category: getRelatedName(row.category),
    categorySlug: getRelatedCategorySlug(row.category),
    shortDescription: row.short_description ?? undefined,
    saleUnit: row.sale_unit,
    customSaleUnit: row.custom_sale_unit ?? undefined,
    unitsPerPackage: row.units_per_package ?? undefined,
    minimumQuantity: row.minimum_quantity,
    priceMode:
      row.price_mode === 'on_request'
        ? 'on-request'
        : 'visible',
    priceInCents: row.price_in_cents ?? undefined,
    available: row.available,
    published: row.published,
    featured: row.featured,
    isNew: row.is_new,
    imageUrl: getProductImageUrl(row.images),
  }
}

function sanitizeSearch(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[,%()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
}

async function loadPublicCategories(): Promise<PublicCategory[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, sort_order')
    .eq('active', true)
    .order('sort_order')
    .order('name')

  if (error) {
    throw new Error(
      `Não foi possível carregar as categorias: ${error.message}`,
    )
  }

  return data ?? []
}

export function getPublicCategories(): Promise<PublicCategory[]> {
  publicCategoriesRequest ??= loadPublicCategories().catch((error) => {
    publicCategoriesRequest = null
    throw error
  })
  return publicCategoriesRequest
}

async function loadPublicBrands(): Promise<PublicBrand[]> {
  const { data, error } = await supabase
    .from('brands')
    .select('id, name')
    .eq('active', true)
    .order('name')

  if (error) {
    throw new Error(
      `Não foi possível carregar as marcas: ${error.message}`,
    )
  }

  return data ?? []
}

export function getPublicBrands(): Promise<PublicBrand[]> {
  publicBrandsRequest ??= loadPublicBrands().catch((error) => {
    publicBrandsRequest = null
    throw error
  })
  return publicBrandsRequest
}

async function loadPublicBrandsForCategory(categoryId: string): Promise<PublicBrand[]> {
  const rows: ProductBrandDatabaseRow[] = []

  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('products')
      .select('brand:brands(id, name)')
      .eq('category_id', categoryId)
      .eq('published', true)
      .eq('available', true)
      .is('archived_at', null)
      .range(from, from + 999)

    if (error) {
      throw new Error(
        `Não foi possível carregar as marcas da categoria: ${error.message}`,
      )
    }

    rows.push(...((data ?? []) as ProductBrandDatabaseRow[]))
    if (!data || data.length < 1000) break
  }

  const uniqueBrands = new Map<string, PublicBrand>()
  for (const row of rows) {
    const relatedBrand = Array.isArray(row.brand) ? row.brand[0] : row.brand
    if (relatedBrand?.id && relatedBrand.name) {
      uniqueBrands.set(relatedBrand.id, relatedBrand)
    }
  }

  return [...uniqueBrands.values()].sort((first, second) =>
    first.name.localeCompare(second.name, 'pt-BR'),
  )
}

export function getPublicBrandsForCategory(categoryId: string): Promise<PublicBrand[]> {
  const currentRequest = publicCategoryBrandsRequests.get(categoryId)
  if (currentRequest) return currentRequest

  const request = loadPublicBrandsForCategory(categoryId).catch((error) => {
    publicCategoryBrandsRequests.delete(categoryId)
    throw error
  })
  publicCategoryBrandsRequests.set(categoryId, request)
  return request
}

async function getBrandIdsMatchingSearch(
  search: string,
): Promise<string[]> {
  if (!search) {
    return []
  }

  const { data, error } = await supabase
    .from('brands')
    .select('id')
    .ilike('name', `%${search}%`)
    .limit(100)

  if (error) {
    throw new Error(
      `Não foi possível pesquisar as marcas: ${error.message}`,
    )
  }

  return (data ?? []).map((brand) => brand.id)
}

export async function getPublicProducts({
  page,
  search,
  categoryId,
  brandId,
  saleUnit,
}: PublicProductsFilters): Promise<PublicProductsResult> {
  const safePage = Math.max(
    Number.isInteger(page) ? page : 1,
    1,
  )

  const normalizedSearch = sanitizeSearch(search)
  const matchingBrandIds =
    await getBrandIdsMatchingSearch(normalizedSearch)

  const from =
    (safePage - 1) * PUBLIC_PRODUCTS_PAGE_SIZE

  const to =
    from + PUBLIC_PRODUCTS_PAGE_SIZE - 1

  let query = supabase
    .from('products')
    .select(
      `
        id,
        name,
        slug,
        sku,
        variant,
        short_description,
        sale_unit,
        custom_sale_unit,
        units_per_package,
        minimum_quantity,
        price_mode,
        price_in_cents,
        available,
        published,
        featured,
        is_new,
        brand:brands(name),
        category:categories(name, slug),
        images:product_images(
          storage_path,
          sort_order
        )
      `,
      {
        count: 'exact',
      },
    )
    .eq('published', true)
    .eq('available', true)
    .is('archived_at', null)

  if (categoryId) {
    query = query.eq('category_id', categoryId)
  }

  if (brandId) {
    query = query.eq('brand_id', brandId)
  }

  if (saleUnit !== 'all') {
    query = query.eq('sale_unit', saleUnit)
  }

  if (normalizedSearch) {
    const searchConditions = [
      `name.ilike.%${normalizedSearch}%`,
      `sku.ilike.%${normalizedSearch}%`,
      `variant.ilike.%${normalizedSearch}%`,
    ]

    if (matchingBrandIds.length > 0) {
      searchConditions.push(
        `brand_id.in.(${matchingBrandIds.join(',')})`,
      )
    }

    query = query.or(searchConditions.join(','))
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

  const products =
    ((data ?? []) as ProductDatabaseRow[]).map(mapProduct)

  const total = count ?? 0

  const totalPages = Math.max(
    Math.ceil(total / PUBLIC_PRODUCTS_PAGE_SIZE),
    1,
  )

  return {
    products,
    total,
    totalPages,
    currentPage: safePage,
  }
}

export async function getFeaturedPublicProducts(
  limit = 8,
): Promise<Product[]> {
  const safeLimit = Math.min(
    Math.max(Math.trunc(limit), 1),
    12,
  )

  const selection = `
    id,
    name,
    slug,
    sku,
    variant,
    short_description,
    sale_unit,
    custom_sale_unit,
    units_per_package,
    minimum_quantity,
    price_mode,
    price_in_cents,
    available,
    published,
    featured,
    is_new,
    brand:brands(name),
    category:categories(name, slug),
    images:product_images(
      storage_path,
      sort_order
    )
  `

  const { data, error } = await supabase
    .from('products')
    .select(selection)
    .eq('published', true)
    .eq('available', true)
    .eq('featured', true)
    .is('archived_at', null)
    .order('category(name)', { ascending: true, nullsFirst: false })
    .order('brand(name)', { ascending: true, nullsFirst: false })
    .order('name', { ascending: true, nullsFirst: false })
    .order('sku', { ascending: true, nullsFirst: false })
    .limit(safeLimit)

  if (error) {
    throw new Error(
      `Não foi possível carregar os destaques: ${error.message}`,
    )
  }

  const featuredProducts = (
    (data ?? []) as ProductDatabaseRow[]
  ).map(mapProduct)

  if (featuredProducts.length >= safeLimit) {
    return featuredProducts
  }

  const { data: fallbackData, error: fallbackError } =
    await supabase
      .from('products')
      .select(selection)
      .eq('published', true)
      .eq('available', true)
      .is('archived_at', null)
      .order('category(name)', { ascending: true, nullsFirst: false })
      .order('brand(name)', { ascending: true, nullsFirst: false })
      .order('name', { ascending: true, nullsFirst: false })
      .order('sku', { ascending: true, nullsFirst: false })
      .limit(safeLimit)

  if (fallbackError) {
    throw new Error(
      `Não foi possível carregar os produtos da Home: ${fallbackError.message}`,
    )
  }

  const productIds = new Set(
    featuredProducts.map((product) => product.id),
  )

  const fallbackProducts = (
    (fallbackData ?? []) as ProductDatabaseRow[]
  )
    .map(mapProduct)
    .filter((product) => !productIds.has(product.id))

  return applyProductOrdering([
    ...featuredProducts,
    ...fallbackProducts,
  ]).slice(0, safeLimit)
}
