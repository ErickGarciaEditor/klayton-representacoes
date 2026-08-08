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
        if (isCurrent) {
          setStatus('error')
        }
      }
    }

    void loadCategories()

    return () => {
      isCurrent = false
    }
  }, [])

  if (
    status === 'error' ||
    (status === 'success' && categories.length === 0)
  ) {
    return null
  }

  return (
    <section
      className="k3-home-categories k3-section"
      id="categorias"
      aria-labelledby="k3-categories-title"
    >
      <div className="k3-container">
        <header className="k3-home-section-heading">
          <div>
            <p className="k3-eyebrow">
              Comprar por categoria
            </p>

            <h2
              className="k3-heading"
              id="k3-categories-title"
            >
              O que você procura?
            </h2>
          </div>

          <a
            className="k3-home-section-link"
            href="/catalogo"
          >
            Ver tudo
            <span aria-hidden="true">→</span>
          </a>
        </header>

        {status === 'loading' ? (
          <div
            className="k3-category-track"
            role="status"
            aria-label="Carregando categorias"
          >
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                className="k3-category-skeleton"
                key={index}
                aria-hidden="true"
              />
            ))}
          </div>
        ) : (
          <ul className="k3-category-track">
            {categories.map((category) => (
              <li key={category.id}>
                <a
                  href={`/catalogo?categoria=${encodeURIComponent(
                    category.id,
                  )}`}
                >
                  <span>{category.name}</span>

                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                  >
                    <path
                      d="M5 12h13M14 7l5 5-5 5"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                    />
                  </svg>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
