import { formatProductPrice, getSaleUnitLabel } from '../../lib/catalog'
import type { Product } from '../../types/catalog'

interface ProductCardProps {
  product: Product
  onAddToCart?: (product: Product) => void
}

export function ProductCard({
  product,
  onAddToCart,
}: ProductCardProps) {
  const saleUnitLabel = getSaleUnitLabel(product)
  const priceLabel = formatProductPrice(product)

  return (
    <article className="product-card">
      <div className="product-card__image">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={`Imagem do produto ${product.name}`}
            loading="lazy"
          />
        ) : (
          <div className="product-card__image-placeholder" aria-hidden="true">
            <span>Imagem em preparação</span>
          </div>
        )}

        <div className="product-card__badges">
          {product.featured && (
            <span className="product-card__badge">Destaque</span>
          )}

          {product.isNew && (
            <span className="product-card__badge">Novidade</span>
          )}
        </div>
      </div>

      <div className="product-card__content">
        <div className="product-card__metadata">
          <span>{product.brand}</span>
          <span>{product.category}</span>
        </div>

        <h3 className="product-card__title">{product.name}</h3>

        {product.sku && (
          <p className="product-card__sku">Referência: {product.sku}</p>
        )}

        {product.shortDescription && (
          <p className="product-card__description">
            {product.shortDescription}
          </p>
        )}

        <dl className="product-card__commercial-data">
          <div>
            <dt>Venda</dt>
            <dd>Por {saleUnitLabel}</dd>
          </div>

          {product.unitsPerPackage && (
            <div>
              <dt>Conteúdo</dt>
              <dd>
                {product.unitsPerPackage}{' '}
                {product.unitsPerPackage === 1 ? 'unidade' : 'unidades'}
              </dd>
            </div>
          )}

          {product.minimumQuantity && product.minimumQuantity > 1 && (
            <div>
              <dt>Mínimo</dt>
              <dd>
                {product.minimumQuantity} {saleUnitLabel}
                {product.minimumQuantity > 1 ? 's' : ''}
              </dd>
            </div>
          )}
        </dl>

        <div className="product-card__footer">
          <div>
            <span className="product-card__price">{priceLabel}</span>

            {product.priceMode === 'visible' && (
              <span className="product-card__price-unit">
                por {saleUnitLabel}
              </span>
            )}
          </div>

          <button
            className="button button--primary product-card__button"
            type="button"
            disabled={!product.available}
            onClick={() => onAddToCart?.(product)}
          >
            {product.available ? 'Adicionar' : 'Indisponível'}
          </button>
        </div>
      </div>
    </article>
  )
}
