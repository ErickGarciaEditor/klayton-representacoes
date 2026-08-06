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
      <div className="catalog-empty">
        <div className="catalog-empty__symbol" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div>
          <h3>Nenhum produto encontrado</h3>

          <p>
            Tente outro nome, marca, categoria ou forma de venda.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="product-grid">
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
