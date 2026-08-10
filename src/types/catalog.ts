export type SaleUnit =
  | 'unit'
  | 'package'
  | 'pack'
  | 'box'
  | 'bundle'
  | 'kit'
  | 'other'

export type PriceMode = 'visible' | 'on-request'

export interface Product {
  id: string
  name: string
  slug: string
  sku?: string
  variant?: string
  brand: string
  category: string
  categorySlug?: string
  shortDescription?: string
  imageUrl?: string
  saleUnit: SaleUnit
  customSaleUnit?: string
  unitsPerPackage?: number
  minimumQuantity?: number
  priceMode: PriceMode
  priceInCents?: number
  available: boolean
  published: boolean
  featured?: boolean
  isNew?: boolean
}
