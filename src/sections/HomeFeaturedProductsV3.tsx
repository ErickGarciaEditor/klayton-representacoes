import { useEffect, useState } from 'react'
import { ProductCard } from '../components/catalog/ProductCard'
import { useCart } from '../context/useCart'
import {
  getFeaturedPublicProducts,
} from '../services/catalog'
import type { Product } from '../types/catalog'

type LoadingState = 'loading' | 'success' | 'error'

export function HomeFeaturedProductsV3() {
  const { addItem } = useCart()

  const [products, setProducts] =
    useState<Product[]>([])

  const [status, setStatus] =
    useState<LoadingState>('loading')

  useEffect(() => {
    let isCurrent = true

    async function loadProducts() {
      try {
        const result =
          await getFeaturedPublicProducts(8)

        if (!isCurrent) {
          return
        }

        setProducts(result)
        setStatus('success')
      } catch {
        if (isCurrent) {
          setStatus('error')
        }
      }
    }

    void loadProducts()

    return () => {
      isCurrent = false
    }
  }, [])

  if (
    status === 'error' ||
    (status === 'success' && products.length === 0)
  ) {
    return null
  }

  return (
    <section
      className="k3-home-featured k3-section"
      aria-labelledby="k3-featured-title"
    >
      <div className="k3-container">
        <header className="k3-home-section-heading">
          <div>
            <p className="k3-eyebrow">
              Seleção do catálogo
            </p>

            <h2
              className="k3-heading"
              id="k3-featured-title"
            >
              Produtos em destaque
            </h2>
          </div>

          <a
            className="k3-home-section-link"
            href="/catalogo"
          >
            Ver catálogo
            <span aria-hidden="true">→</span>
          </a>
        </header>

        {status === 'loading' ? (
          <div
            className="k3-featured-track"
            role="status"
            aria-label="Carregando produtos em destaque"
          >
            {Array.from({ length: 4 }).map((_, index) => (
              <article
                className="k3-product-skeleton"
                key={index}
                aria-hidden="true"
              >
                <div />
                <span />
                <strong />
                <i />
              </article>
            ))}
          </div>
        ) : (
          <div className="k3-featured-track">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={addItem}
              />
            ))}
          </div>
        )}

        <a
          className="k3-button k3-button--secondary k3-home-featured__all"
          href="/catalogo"
        >
          Ver todos os produtos
          <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  )
}
