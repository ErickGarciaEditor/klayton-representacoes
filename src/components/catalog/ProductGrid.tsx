import type { Product } from '../../types/catalog'
import { ProductCard } from './ProductCard'

interface ProductGridProps {
  products: Product[]
  onAddToCart?: (product: Product) => void
}

export function ProductGrid({
  products,
  onAddToCart,
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="catalog-v2-empty">
        <strong>Nenhum produto encontrado</strong>

        <p>
          Tente pesquisar outro nome, marca,
          referência ou categoria.
        </p>
      </div>
    )
  }

  return (
    <div className="catalog-product-grid">
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
        />
      ))}
    </div>
  )
}
