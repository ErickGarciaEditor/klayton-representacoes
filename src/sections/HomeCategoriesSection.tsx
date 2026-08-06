import { useEffect, useState } from 'react'
import {
  getPublicCategories,
  type PublicCategory,
} from '../services/catalog'

type LoadingState = 'loading' | 'success' | 'error'

const MAX_VISIBLE_CATEGORIES = 8

export function HomeCategoriesSection() {
  const [categories, setCategories] =
    useState<PublicCategory[]>([])

  const [status, setStatus] =
    useState<LoadingState>('loading')

  useEffect(() => {
    let isCurrent = true

    async function loadCategories() {
      setStatus('loading')

      try {
        const result = await getPublicCategories()

        if (!isCurrent) {
          return
        }

        setCategories(
          result.slice(0, MAX_VISIBLE_CATEGORIES),
        )
        setStatus('success')
      } catch {
        if (!isCurrent) {
          return
        }

        setStatus('error')
      }
    }

    void loadCategories()

    return () => {
      isCurrent = false
    }
  }, [])

  if (status === 'error') {
    return null
  }

  return (
    <section
      className="home-categories-v2"
      aria-labelledby="home-categories-title"
    >
      <div className="ds-container">
        <header className="home-section-heading">
          <div>
            <p className="ds-kicker">
              Encontre mais rápido
            </p>

            <h2 id="home-categories-title">
              Explore por categoria.
            </h2>
          </div>

          <a href="/catalogo">
            Ver catálogo completo
            <span aria-hidden="true">↗</span>
          </a>
        </header>

        {status === 'loading' && (
          <div
            className="home-section-feedback"
            role="status"
          >
            Carregando categorias…
          </div>
        )}

        {status === 'success' &&
          categories.length > 0 && (
            <ul className="home-categories-v2__grid">
              {categories.map((category, index) => (
                <li key={category.id}>
                  <a
                    href={`/catalogo?categoria=${encodeURIComponent(
                      category.id,
                    )}`}
                  >
                    <span
                      className="home-categories-v2__number"
                      aria-hidden="true"
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <strong>{category.name}</strong>

                    <span
                      className="home-categories-v2__arrow"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
      </div>
    </section>
  )
}
