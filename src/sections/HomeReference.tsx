import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ProductCard } from '../components/catalog/ProductCard'
import { useCart } from '../context/useCart'
import {
  getFeaturedPublicProducts,
  getPublicBrands,
  getPublicCategories,
  type PublicBrand,
  type PublicCategory,
} from '../services/catalog'
import type { Product } from '../types/catalog'

type LoadingState = 'loading' | 'success' | 'error'

export function HomeReference() {
  const { addItem } = useCart()

  const [categories, setCategories] =
    useState<PublicCategory[]>([])

  const [brands, setBrands] =
    useState<PublicBrand[]>([])

  const [products, setProducts] =
    useState<Product[]>([])

  const [status, setStatus] =
    useState<LoadingState>('loading')

  useEffect(() => {
    let isCurrent = true

    async function loadHomeData() {
      try {
        const [
          loadedCategories,
          loadedBrands,
          loadedProducts,
        ] = await Promise.all([
          getPublicCategories(),
          getPublicBrands(),
          getFeaturedPublicProducts(8),
        ])

        if (!isCurrent) {
          return
        }

        setCategories(loadedCategories.slice(0, 8))
        setBrands(loadedBrands.slice(0, 12))
        setProducts(loadedProducts)
        setStatus('success')
      } catch {
        if (isCurrent) {
          setStatus('error')
        }
      }
    }

    void loadHomeData()

    return () => {
      isCurrent = false
    }
  }, [])

  return (
    <>
      <section className="ref-hero">
        <div className="ref-container ref-hero__grid">
          <div className="ref-hero__content">
            <span className="ref-kicker">
              Representação comercial no Norte do Paraná
            </span>

            <h1>
              Produtos para abastecer sua loja.
            </h1>

            <p>
              Encontre marcas e categorias do catálogo,
              selecione os produtos e envie sua solicitação
              comercial de forma simples.
            </p>

            <form
              className="ref-hero__search"
              action="/catalogo"
              method="get"
              role="search"
            >
              <label
                className="k4-visually-hidden"
                htmlFor="ref-home-search"
              >
                Buscar produtos no catálogo
              </label>

              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
              >
                <circle
                  cx="10.5"
                  cy="10.5"
                  r="5.75"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />

                <path
                  d="m15 15 4.25 4.25"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.8"
                />
              </svg>

              <input
                id="ref-home-search"
                name="busca"
                type="search"
                placeholder="Buscar produto, marca ou referência"
              />

              <button type="submit">
                Buscar
              </button>
            </form>

            <div className="ref-hero__actions">
              <Link
                className="ref-button ref-button--orange"
                to="/catalogo"
              >
                Ver catálogo
              </Link>

              <a
                className="ref-button ref-button--light"
                href="#contato"
              >
                Falar com Klayton
              </a>
            </div>
          </div>

          <div className="ref-hero__visual">
            <div className="ref-hero__visual-card">
              <span>Catálogo para lojistas</span>

              <strong>
                Encontre, selecione e solicite.
              </strong>

              <div>
                <span>01</span>
                <p>Explore produtos e categorias.</p>
              </div>

              <div>
                <span>02</span>
                <p>Adicione os itens à sacola.</p>
              </div>

              <div>
                <span>03</span>
                <p>Finalize pelo WhatsApp.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="ref-benefits"
        aria-label="Benefícios"
      >
        <div className="ref-container">
          <div>
            <strong>Catálogo organizado</strong>
            <span>
              Produtos separados por marca e categoria.
            </span>
          </div>

          <div>
            <strong>Pedido sem pagamento online</strong>
            <span>
              A solicitação é confirmada comercialmente.
            </span>
          </div>

          <div>
            <strong>Atendimento direto</strong>
            <span>
              Continue a negociação pelo WhatsApp.
            </span>
          </div>
        </div>
      </section>

      {status !== 'error' && (
        <section
          className="ref-section ref-categories"
          id="categorias"
        >
          <div className="ref-container">
            <header className="ref-section__header">
              <div>
                <span className="ref-kicker">
                  Comprar por categoria
                </span>

                <h2>
                  Encontre o que sua loja precisa.
                </h2>
              </div>

              <Link to="/catalogo">
                Ver catálogo
              </Link>
            </header>

            {status === 'loading' ? (
              <div className="ref-category-grid">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div
                    className="ref-category-card ref-skeleton"
                    key={index}
                  />
                ))}
              </div>
            ) : (
              <div className="ref-category-grid">
                {categories.map((category, index) => (
                  <Link
                    className="ref-category-card"
                    key={category.id}
                    to={`/catalogo?categoria=${encodeURIComponent(
                      category.id,
                    )}`}
                  >
                    <span className="ref-category-card__number">
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <strong>{category.name}</strong>

                    <span
                      className="ref-category-card__arrow"
                      aria-hidden="true"
                    >
                      →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {status !== 'error' && (
        <section className="ref-section ref-products">
          <div className="ref-container">
            <header className="ref-section__header">
              <div>
                <span className="ref-kicker">
                  Mais procurados
                </span>

                <h2>
                  Produtos em destaque.
                </h2>
              </div>

              <Link to="/catalogo">
                Ver todos
              </Link>
            </header>

            {status === 'loading' ? (
              <div className="ref-product-grid">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    className="ref-product-skeleton"
                    key={index}
                  >
                    <div />
                    <span />
                    <strong />
                  </div>
                ))}
              </div>
            ) : (
              <div className="ref-product-grid">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onAddToCart={addItem}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {status !== 'error' && brands.length > 0 && (
        <section
          className="ref-section ref-brands"
          id="marcas"
        >
          <div className="ref-container">
            <header className="ref-section__header">
              <div>
                <span className="ref-kicker">
                  Marcas representadas
                </span>

                <h2>
                  Marcas que fazem parte do catálogo.
                </h2>
              </div>
            </header>

            <div className="ref-brands__grid">
              {brands.map((brand) => (
                <Link
                  key={brand.id}
                  to={`/catalogo?marca=${encodeURIComponent(
                    brand.id,
                  )}`}
                >
                  {brand.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        className="ref-section ref-why"
        id="como-comprar"
      >
        <div className="ref-container ref-why__grid">
          <div>
            <span className="ref-kicker">
              Como funciona
            </span>

            <h2>
              Um processo simples para o lojista.
            </h2>
          </div>

          <div className="ref-why__steps">
            <article>
              <span>01</span>

              <div>
                <strong>Escolha os produtos</strong>
                <p>
                  Pesquise no catálogo e filtre pelas opções
                  disponíveis.
                </p>
              </div>
            </article>

            <article>
              <span>02</span>

              <div>
                <strong>Monte sua sacola</strong>
                <p>
                  Ajuste as quantidades de acordo com sua
                  necessidade.
                </p>
              </div>
            </article>

            <article>
              <span>03</span>

              <div>
                <strong>Envie a solicitação</strong>
                <p>
                  Os dados seguem para atendimento comercial
                  pelo WhatsApp.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section
        className="ref-contact"
        id="contato"
      >
        <div className="ref-container ref-contact__grid">
          <div>
            <span className="ref-kicker ref-kicker--light">
              Atendimento comercial
            </span>

            <h2>
              Precisa de ajuda para montar seu pedido?
            </h2>

            <p>
              Fale diretamente com a Klayton Representações.
            </p>
          </div>

          <a
            className="ref-button ref-button--orange"
            href="https://wa.me/"
            target="_blank"
            rel="noreferrer"
          >
            Chamar no WhatsApp
          </a>
        </div>
      </section>
    </>
  )
}
