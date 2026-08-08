interface ProductVisualSource {
  name: string
  brand?: string | null
  category?: string | null
  imageUrl?: string | null
}

export type ProductVisual =
  | { kind: 'image'; src: string }
  | { kind: 'brand'; brand: string; context: 'Essências' }
  | { kind: 'typographic'; label: string }

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
}

export function getProductVisualFallback(
  product: ProductVisualSource,
): ProductVisual {
  if (product.imageUrl) {
    return { kind: 'image', src: product.imageUrl }
  }

  const category = normalize(product.category ?? '')
  const brand = product.brand?.trim()

  if (
    category.includes('ESSENCIA') &&
    brand &&
    normalize(brand) !== 'NAO INFORMADA'
  ) {
    return { kind: 'brand', brand, context: 'Essências' }
  }

  return {
    kind: 'typographic',
    label: brand && normalize(brand) !== 'NAO INFORMADA'
      ? brand
      : product.name,
  }
}
