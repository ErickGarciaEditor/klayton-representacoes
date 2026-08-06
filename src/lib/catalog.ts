import type { Product, SaleUnit } from '../types/catalog'

const saleUnitLabels: Record<SaleUnit, string> = {
  unit: 'unidade',
  package: 'pacote',
  pack: 'pack',
  box: 'caixa',
  bundle: 'fardo',
  kit: 'kit',
  other: 'outra forma',
}

export function getSaleUnitLabel(product: Product): string {
  if (product.saleUnit === 'other' && product.customSaleUnit) {
    return product.customSaleUnit
  }

  return saleUnitLabels[product.saleUnit]
}

export function formatProductPrice(product: Product): string {
  if (
    product.priceMode === 'on-request' ||
    typeof product.priceInCents !== 'number'
  ) {
    return 'Preço sob consulta'
  }

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(product.priceInCents / 100)
}
