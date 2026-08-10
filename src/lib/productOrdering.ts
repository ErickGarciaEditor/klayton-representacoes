interface CatalogOrderProduct {
  category?: string | null
  brand?: string | null
  name?: string | null
  sku?: string | null
}

const catalogCollator = new Intl.Collator('pt-BR', {
  sensitivity: 'base',
  numeric: true,
  usage: 'sort',
})

function isMissingName(value: string | null | undefined): boolean {
  return !value?.trim() || value.trim().toLocaleLowerCase('pt-BR') === 'não informada'
}

function compareNames(
  first: string | null | undefined,
  second: string | null | undefined,
): number {
  const firstMissing = isMissingName(first)
  const secondMissing = isMissingName(second)

  if (firstMissing !== secondMissing) return firstMissing ? 1 : -1
  if (firstMissing && secondMissing) return 0

  return catalogCollator.compare(first!.trim(), second!.trim())
}

export function compareProductsByCatalogOrder(
  first: CatalogOrderProduct,
  second: CatalogOrderProduct,
): number {
  return compareNames(first.category, second.category) ||
    compareNames(first.brand, second.brand) ||
    compareNames(first.name, second.name) ||
    compareNames(first.sku, second.sku)
}

export function applyProductOrdering<T extends CatalogOrderProduct>(products: T[]): T[] {
  return [...products].sort(compareProductsByCatalogOrder)
}
