import {
  formatProductPrice,
  getSaleUnitLabel,
} from '../../lib/catalog'
import type { Product } from '../../types/catalog'

interface ProductCardProps {
  product: Product
  onAddToCart?: (product: Product) => void
}

export function ProductCard({
  product,
  onAddToCart,
}: ProductCardProps) {
  const priceLabel = formatProductPrice(product)
  const saleUnitLabel = getSaleUnitLabel(product)

  return (
    <article className="catalog-product">
      <div className="catalog-product__media">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={`Imagem do produto ${product.name}`}
            loading="lazy"
            width="480"
            height="480"
          />
        ) : (
          <div
            className="catalog-product__placeholder"
            aria-hidden="true"
          >
            <span>Imagem em preparação</span>
          </div>
        )}

        {(product.featured || product.isNew) && (
          <div className="catalog-product__badges">
            {product.featured && (
              <span>Destaque</span>
            )}

            {product.isNew && (
              <span>Novidade</span>
            )}
          </div>
        )}
      </div>

      <div className="catalog-product__body">
        <div className="catalog-product__identity">
          <span className="catalog-product__brand">
            {product.brand}
          </span>

          <h3 title={product.name}>
            {product.name}
          </h3>

          <p className="catalog-product__reference">
            {product.sku
              ? `Ref. ${product.sku}`
              : `Venda por ${saleUnitLabel}`}
          </p>
        </div>

        <div className="catalog-product__purchase">
          <div className="catalog-product__price-group">
            <strong>{priceLabel}</strong>

            {product.priceMode === 'visible' && (
              <span>por {saleUnitLabel}</span>
            )}
          </div>

          <button
            className="catalog-product__add"
            type="button"
            disabled={!product.available}
            aria-label={
              product.available
                ? `Adicionar ${product.name} à sacola`
                : `${product.name} está indisponível`
            }
            onClick={() => onAddToCart?.(product)}
          >
            {product.available ? (
              <>
                <span aria-hidden="true">+</span>
                <span>Adicionar</span>
              </>
            ) : (
              'Indisponível'
            )}
          </button>
        </div>
      </div>
    </article>
  )
}
