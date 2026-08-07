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
    <article className="catalog-product k3-product-card">
      <div className="catalog-product__media k3-product-card__media">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            width="480"
            height="480"
          />
        ) : (
          <div
            className="k3-product-card__placeholder"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24">
              <path
                d="M4 5h16v14H4V5Zm3 10 3.5-4 2.5 3 2-2 3 3"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.5"
              />
            </svg>

            <span>Imagem em preparação</span>
          </div>
        )}

        {(product.featured || product.isNew) && (
          <div className="k3-product-card__badges">
            {product.isNew && (
              <span className="k3-product-card__badge k3-product-card__badge--new">
                Novo
              </span>
            )}

            {product.featured && (
              <span className="k3-product-card__badge">
                Destaque
              </span>
            )}
          </div>
        )}
      </div>

      <div className="k3-product-card__body">
        <div className="k3-product-card__identity">
          <span className="k3-product-card__brand">
            {product.brand}
          </span>

          <h3 title={product.name}>
            {product.name}
          </h3>

          <span className="k3-product-card__reference">
            {product.sku
              ? `Ref. ${product.sku}`
              : `Venda por ${saleUnitLabel}`}
          </span>
        </div>

        <div className="k3-product-card__footer">
          <div className="k3-product-card__price">
            <strong>{priceLabel}</strong>

            {product.priceMode === 'visible' && (
              <span>{saleUnitLabel}</span>
            )}
          </div>

          <button
            className="k3-product-card__add"
            type="button"
            disabled={!product.available}
            aria-label={
              product.available
                ? `Adicionar ${product.name} à sacola`
                : `${product.name} está indisponível`
            }
            title={
              product.available
                ? 'Adicionar à sacola'
                : 'Produto indisponível'
            }
            onClick={() => onAddToCart?.(product)}
          >
            {product.available ? (
              <>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M6.5 8.5h11l1 11h-13l1-11Z"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.7"
                  />

                  <path
                    d="M9 9V6.75a3 3 0 0 1 6 0V9M12 12v4M10 14h4"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="1.7"
                  />
                </svg>

                <span>Adicionar</span>
              </>
            ) : (
              <span>Indisponível</span>
            )}
          </button>
        </div>
      </div>
    </article>
  )
}
