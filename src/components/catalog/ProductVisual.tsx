import { useState } from 'react'
import { getProductVisualFallback } from '../../lib/productVisual'

interface ProductVisualProps {
  product: {
    name: string
    brand?: string | null
    category?: string | null
    imageUrl?: string | null
  }
  imageAlt: string
  imageWidth?: number
  imageHeight?: number
}

export function ProductVisual({
  product,
  imageAlt,
  imageWidth = 480,
  imageHeight = 480,
}: ProductVisualProps) {
  const visual = getProductVisualFallback(product)
  const [failedImage, setFailedImage] = useState<string | null>(null)

  if (visual.kind === 'image' && failedImage !== visual.src) {
    return (
      <img
        src={visual.src}
        alt={imageAlt}
        loading="lazy"
        decoding="async"
        width={imageWidth}
        height={imageHeight}
        onError={() => setFailedImage(visual.src)}
      />
    )
  }

  const fallback = visual.kind === 'image'
    ? getProductVisualFallback({ ...product, imageUrl: null })
    : visual

  if (fallback.kind === 'brand') {
    return (
      <div
        className="product-visual-fallback product-visual-fallback--brand"
        role="img"
        aria-label={`Produto ${product.name} sem foto individual. Identidade visual da marca ${fallback.brand}.`}
      >
        <strong>{fallback.brand}</strong>
        <span>{fallback.context}</span>
        <small>Imagem não disponível</small>
      </div>
    )
  }

  return (
    <div
      className="product-visual-fallback product-visual-fallback--typographic"
      role="img"
      aria-label={`Produto ${product.name} sem imagem disponível.`}
    >
      <strong>
        {fallback.kind === 'typographic'
          ? fallback.label
          : product.name}
      </strong>
      <small>Imagem não disponível</small>
    </div>
  )
}
