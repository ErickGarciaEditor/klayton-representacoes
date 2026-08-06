import { useEffect, useState } from 'react'
import {
  getPublicBrands,
  type PublicBrand,
} from '../services/catalog'

type LoadingState = 'loading' | 'success' | 'error'

const MAX_VISIBLE_BRANDS = 16

export function BrandsSection() {
  const [brands, setBrands] = useState<PublicBrand[]>([])
  const [status, setStatus] =
    useState<LoadingState>('loading')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadBrands() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const result = await getPublicBrands()

        if (!isCurrent) {
          return
        }

        setBrands(result.slice(0, MAX_VISIBLE_BRANDS))
        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar as marcas.',
        )
        setStatus('error')
      }
    }

    void loadBrands()

    return () => {
      isCurrent = false
    }
  }, [])

  return (
    <section
      className="brands-section"
      id="marcas"
      aria-labelledby="brands-section-title"
    >
      <div className="container">
        <header className="brands-section__header">
          <div>
            <p className="eyebrow">Linhas disponíveis</p>

            <h2 id="brands-section-title">
              Marcas presentes no catálogo.
            </h2>
          </div>

          <p>
            Consulte os produtos por marca e encontre com mais
            rapidez as opções para reposição da sua loja.
          </p>
        </header>

        {status === 'loading' && (
          <div
            className="brands-section__feedback"
            role="status"
          >
            Carregando marcas…
          </div>
        )}

        {status === 'error' && (
          <div
            className="brands-section__feedback brands-section__feedback--error"
            role="alert"
          >
            <strong>As marcas não puderam ser carregadas.</strong>
            <span>{errorMessage}</span>
          </div>
        )}

        {status === 'success' && brands.length === 0 && (
          <div className="brands-section__feedback">
            As marcas serão exibidas aqui quando estiverem
            disponíveis no catálogo.
          </div>
        )}

        {status === 'success' && brands.length > 0 && (
          <>
            <ul className="brands-section__list">
              {brands.map((brand) => (
                <li key={brand.id}>
                  <a
                    className="brands-section__link"
                    href={`/catalogo?marca=${encodeURIComponent(
                      brand.id,
                    )}`}
                  >
                    <span>{brand.name}</span>

                    <span
                      className="brands-section__arrow"
                      aria-hidden="true"
                    >
                      ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>

            <div className="brands-section__footer">
              <a
                className="brands-section__all-link"
                href="/catalogo"
              >
                Ver catálogo completo
              </a>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
