import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
} from 'react'
import { useSearchParams } from 'react-router'
import { ProductGrid } from '../components/catalog/ProductGrid'
import { useCart } from '../context/useCart'
import {
  getPublicBrands,
  getPublicCategories,
  getPublicProducts,
  type PublicBrand,
  type PublicCategory,
} from '../services/catalog'
import type { Product, SaleUnit } from '../types/catalog'

const saleUnitOptions: Array<{
  value: 'all' | SaleUnit
  label: string
}> = [
  { value: 'all', label: 'Todas as formas' },
  { value: 'unit', label: 'Unidade' },
  { value: 'package', label: 'Pacote' },
  { value: 'pack', label: 'Pack' },
  { value: 'box', label: 'Caixa' },
  { value: 'bundle', label: 'Fardo' },
  { value: 'kit', label: 'Kit' },
  { value: 'other', label: 'Outra forma' },
]

type LoadingState = 'loading' | 'success' | 'error'

function parsePage(value: string | null): number {
  const parsedValue = Number(value)

  if (!Number.isInteger(parsedValue) || parsedValue < 1) {
    return 1
  }

  return parsedValue
}

function parseSaleUnit(
  value: string | null,
): 'all' | SaleUnit {
  const validValues: Array<'all' | SaleUnit> = [
    'all',
    'unit',
    'package',
    'pack',
    'box',
    'bundle',
    'kit',
    'other',
  ]

  return validValues.includes(value as 'all' | SaleUnit)
    ? (value as 'all' | SaleUnit)
    : 'all'
}

function getVisiblePages(
  currentPage: number,
  totalPages: number,
): number[] {
  const maximumVisiblePages = 7

  if (totalPages <= maximumVisiblePages) {
    return Array.from(
      { length: totalPages },
      (_, index) => index + 1,
    )
  }

  let startPage = Math.max(currentPage - 3, 1)
  let endPage = startPage + maximumVisiblePages - 1

  if (endPage > totalPages) {
    endPage = totalPages
    startPage = endPage - maximumVisiblePages + 1
  }

  return Array.from(
    { length: endPage - startPage + 1 },
    (_, index) => startPage + index,
  )
}

export function CatalogSection() {
  const { addItem } = useCart()
  const [searchParams, setSearchParams] = useSearchParams()

  const currentPage = parsePage(
    searchParams.get('pagina'),
  )

  const currentSearch =
    searchParams.get('busca')?.trim() ?? ''

  const selectedCategory =
    searchParams.get('categoria') ?? ''

  const selectedBrand =
    searchParams.get('marca') ?? ''

  const selectedSaleUnit = parseSaleUnit(
    searchParams.get('venda'),
  )

  const [searchInput, setSearchInput] =
    useState(currentSearch)

  const [products, setProducts] =
    useState<Product[]>([])

  const [categories, setCategories] =
    useState<PublicCategory[]>([])

  const [brands, setBrands] =
    useState<PublicBrand[]>([])

  const [totalProducts, setTotalProducts] =
    useState(0)

  const [totalPages, setTotalPages] =
    useState(1)

  const [status, setStatus] =
    useState<LoadingState>('loading')

  const [errorMessage, setErrorMessage] =
    useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadOptions() {
      try {
        const [loadedCategories, loadedBrands] =
          await Promise.all([
            getPublicCategories(),
            getPublicBrands(),
          ])

        if (!isCurrent) {
          return
        }

        setCategories(loadedCategories)
        setBrands(loadedBrands)
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar os filtros.',
        )
      }
    }

    void loadOptions()

    return () => {
      isCurrent = false
    }
  }, [])

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      setSearchInput(currentSearch)
    })

    return () => {
      window.cancelAnimationFrame(frameId)
    }
  }, [currentSearch])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      const normalizedInput = searchInput.trim()

      if (normalizedInput === currentSearch) {
        return
      }

      const nextParams =
        new URLSearchParams(searchParams)

      if (normalizedInput) {
        nextParams.set('busca', normalizedInput)
      } else {
        nextParams.delete('busca')
      }

      nextParams.set('pagina', '1')
      setSearchParams(nextParams)
    }, 400)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [
    currentSearch,
    searchInput,
    searchParams,
    setSearchParams,
  ])

  useEffect(() => {
    let isCurrent = true

    async function loadProducts() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const result = await getPublicProducts({
          page: currentPage,
          search: currentSearch,
          categoryId: selectedCategory,
          brandId: selectedBrand,
          saleUnit: selectedSaleUnit,
        })

        if (!isCurrent) {
          return
        }

        if (
          result.total > 0 &&
          currentPage > result.totalPages
        ) {
          const nextParams =
            new URLSearchParams(searchParams)

          nextParams.set(
            'pagina',
            result.totalPages.toString(),
          )

          setSearchParams(nextParams, {
            replace: true,
          })

          return
        }

        setProducts(result.products)
        setTotalProducts(result.total)
        setTotalPages(result.totalPages)
        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar o catálogo.',
        )

        setStatus('error')
      }
    }

    void loadProducts()

    return () => {
      isCurrent = false
    }
  }, [
    currentPage,
    currentSearch,
    searchParams,
    selectedBrand,
    selectedCategory,
    selectedSaleUnit,
    setSearchParams,
  ])

  const visiblePages = useMemo(
    () => getVisiblePages(currentPage, totalPages),
    [currentPage, totalPages],
  )

  function updateFilter(
    key: 'categoria' | 'marca' | 'venda',
    value: string,
  ) {
    const nextParams =
      new URLSearchParams(searchParams)

    if (!value || value === 'all') {
      nextParams.delete(key)
    } else {
      nextParams.set(key, value)
    }

    nextParams.set('pagina', '1')
    setSearchParams(nextParams)
  }

  function goToPage(page: number) {
    const safePage = Math.min(
      Math.max(page, 1),
      totalPages,
    )

    const nextParams =
      new URLSearchParams(searchParams)

    nextParams.set('pagina', safePage.toString())
    setSearchParams(nextParams)

    window.requestAnimationFrame(() => {
      document
        .getElementById('catalogo')
        ?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        })
    })
  }

  function handleBrandChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    updateFilter('marca', event.target.value)
  }

  function handleSaleUnitChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    updateFilter('venda', event.target.value)
  }

  return (
    <section className="catalog-section" id="catalogo">
      <div className="container">
        <header className="catalog-section__header">
          <div>
            <p className="eyebrow">Catálogo comercial</p>

            <h2 className="catalog-section__title">
              Encontre os produtos disponíveis para sua loja.
            </h2>
          </div>

          <p className="catalog-section__description">
            Pesquise por nome, marca ou referência e monte sua
            solicitação de pedido de forma organizada.
          </p>
        </header>

        <div className="catalog-toolbar">
          <div className="catalog-search">
            <label
              className="catalog-search__label"
              htmlFor="catalog-search"
            >
              Buscar produtos
            </label>

            <div className="catalog-search__field">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="20"
                height="20"
              >
                <path
                  d="m21 21-4.35-4.35m2.35-5.65a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="2"
                />
              </svg>

              <input
                id="catalog-search"
                type="search"
                placeholder="Nome, marca ou referência"
                value={searchInput}
                onChange={(event) =>
                  setSearchInput(event.target.value)
                }
              />
            </div>
          </div>

          <div className="catalog-select">
            <label htmlFor="catalog-brand">
              Marca
            </label>

            <select
              id="catalog-brand"
              value={selectedBrand}
              onChange={handleBrandChange}
            >
              <option value="">Todas as marcas</option>

              {brands.map((brand) => (
                <option
                  key={brand.id}
                  value={brand.id}
                >
                  {brand.name}
                </option>
              ))}
            </select>
          </div>

          <div className="catalog-select">
            <label htmlFor="sale-unit">
              Forma de venda
            </label>

            <select
              id="sale-unit"
              value={selectedSaleUnit}
              onChange={handleSaleUnitChange}
            >
              {saleUnitOptions.map((option) => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className="catalog-categories"
          aria-label="Categorias do catálogo"
        >
          <button
            className={`catalog-category${
              selectedCategory === ''
                ? ' catalog-category--active'
                : ''
            }`}
            type="button"
            aria-pressed={selectedCategory === ''}
            onClick={() =>
              updateFilter('categoria', '')
            }
          >
            Todos
          </button>

          {categories.map((category) => {
            const isSelected =
              selectedCategory === category.id

            return (
              <button
                className={`catalog-category${
                  isSelected
                    ? ' catalog-category--active'
                    : ''
                }`}
                type="button"
                key={category.id}
                aria-pressed={isSelected}
                onClick={() =>
                  updateFilter(
                    'categoria',
                    category.id,
                  )
                }
              >
                {category.name}
              </button>
            )
          })}
        </div>

        <div className="catalog-results-header">
          <p>
            <strong>Produtos</strong>

            <span>
              {status === 'success'
                ? `Página ${currentPage} de ${totalPages}`
                : 'Carregando informações do catálogo.'}
            </span>
          </p>

          <span
            className="catalog-results-header__count"
            aria-live="polite"
          >
            {status === 'success'
              ? `${totalProducts.toLocaleString('pt-BR')} ${
                  totalProducts === 1
                    ? 'produto encontrado'
                    : 'produtos encontrados'
                }`
              : 'Carregando…'}
          </span>
        </div>

        {status === 'loading' && (
          <div
            className="catalog-feedback"
            role="status"
          >
            Carregando produtos…
          </div>
        )}

        {status === 'error' && (
          <div
            className="catalog-feedback catalog-feedback--error"
            role="alert"
          >
            <strong>
              Não foi possível carregar o catálogo.
            </strong>

            <span>{errorMessage}</span>
          </div>
        )}

        {status === 'success' && (
          <>
            <ProductGrid
              products={products}
              onAddToCart={addItem}
            />

            {totalProducts > 0 && (
              <nav
                className="catalog-pagination"
                aria-label="Paginação do catálogo"
              >
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    goToPage(currentPage - 1)
                  }
                >
                  Anterior
                </button>

                <div className="catalog-pagination__pages">
                  {visiblePages[0] > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => goToPage(1)}
                      >
                        1
                      </button>

                      {visiblePages[0] > 2 && (
                        <span aria-hidden="true">…</span>
                      )}
                    </>
                  )}

                  {visiblePages.map((page) => (
                    <button
                      className={
                        page === currentPage
                          ? 'catalog-pagination__page--active'
                          : undefined
                      }
                      type="button"
                      key={page}
                      aria-current={
                        page === currentPage
                          ? 'page'
                          : undefined
                      }
                      onClick={() => goToPage(page)}
                    >
                      {page}
                    </button>
                  ))}

                  {visiblePages[
                    visiblePages.length - 1
                  ] < totalPages && (
                    <>
                      {visiblePages[
                        visiblePages.length - 1
                      ] < totalPages - 1 && (
                        <span aria-hidden="true">…</span>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          goToPage(totalPages)
                        }
                      >
                        {totalPages}
                      </button>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={
                    currentPage >= totalPages
                  }
                  onClick={() =>
                    goToPage(currentPage + 1)
                  }
                >
                  Próxima
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  )
}
