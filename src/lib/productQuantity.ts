import type { Product } from '../types/catalog'

export const ESSENCE_CATEGORY_NAME = 'Essências de Narguilé'
export const ESSENCE_CATEGORY_SLUG = 'essencias-de-narguile'
const ESSENCE_QUANTITY_STEP = 5
const ESSENCE_PACK_SIZE = 10

export function isEssenceCategoryName(categoryName: string | undefined): boolean {
  return categoryName === ESSENCE_CATEGORY_NAME
}

export function isEssenceProduct(product: Product): boolean {
  return product.categorySlug
    ? product.categorySlug === ESSENCE_CATEGORY_SLUG
    : isEssenceCategoryName(product.category)
}

export function getProductQuantityStep(product: Product): number {
  return isEssenceProduct(product)
    ? ESSENCE_QUANTITY_STEP
    : 1
}

export function getProductMinimumQuantity(product: Product): number {
  const configuredMinimum = Number.isInteger(product.minimumQuantity) &&
    (product.minimumQuantity ?? 0) > 0
    ? product.minimumQuantity ?? 1
    : 1

  if (!isEssenceProduct(product)) return configuredMinimum

  return Math.ceil(
    Math.max(configuredMinimum, ESSENCE_QUANTITY_STEP) /
      ESSENCE_QUANTITY_STEP,
  ) * ESSENCE_QUANTITY_STEP
}

export function isValidProductQuantity(product: Product, quantity: number): boolean {
  const step = getProductQuantityStep(product)
  return Number.isInteger(quantity) &&
    quantity >= getProductMinimumQuantity(product) &&
    quantity % step === 0
}

export function normalizeProductQuantity(product: Product, quantity: number): number {
  const step = getProductQuantityStep(product)
  const minimum = getProductMinimumQuantity(product)
  const numericQuantity = Number.isFinite(quantity) ? Math.trunc(quantity) : minimum
  const roundedQuantity = Math.ceil(Math.max(numericQuantity, minimum) / step) * step
  const maximumValidQuantity = 999 - (999 % step)
  return Math.min(roundedQuantity, maximumValidQuantity)
}

export function getEssenceTotalQuantity(
  items: ReadonlyArray<{ product: Product; quantity: number }>,
): number {
  return items.reduce(
    (total, item) => isEssenceProduct(item.product)
      ? total + item.quantity
      : total,
    0,
  )
}

export function getEssencePackMissingQuantity(totalQuantity: number): number {
  if (totalQuantity <= 0) return 0

  const remainder = totalQuantity % ESSENCE_PACK_SIZE
  return remainder === 0 ? 0 : ESSENCE_PACK_SIZE - remainder
}
