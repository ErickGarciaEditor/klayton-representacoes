import {
  useEffect,
  useMemo,
  useState,
  useRef,
  type ChangeEvent,
} from 'react'
import { useSearchParams } from 'react-router'
import { ProductGrid } from '../components/catalog/ProductGrid'
import { useCart } from '../context/useCart'
import {
  getPublicBrands,
  getPublicBrandsForCategory,
  getPublicCategories,
  getPublicProducts,
  type PublicBrand,
  type PublicCategory,
} from '../services/catalog'
import type { Product, SaleUnit } from '../types/catalog'
import { isEssenceCategoryName } from '../lib/productQuantity'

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
  const maximumVisiblePages = 5

  if (totalPages <= maximumVisiblePages) {
    return Array.from(
      { length: totalPages },
      (_, index) => index + 1,
    )
  }

  let startPage = Math.max(currentPage - 2, 1)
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

interface CatalogSectionProps {
  title?: string
  subtitle?: string
}

export function CatalogSection({
  title = 'Catálogo de produtos',
  subtitle = 'Encontre produtos por nome, referência, marca ou categoria.',
}: CatalogSectionProps) {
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

  const [categoryBrands, setCategoryBrands] =
    useState<PublicBrand[]>([])

  const [totalProducts, setTotalProducts] =
    useState(0)

  const [totalPages, setTotalPages] =
    useState(1)

  const [status, setStatus] =
    useState<LoadingState>('loading')

  const [errorMessage, setErrorMessage] =
    useState('')

  const [isFiltersOpen, setIsFiltersOpen] =
    useState(false)
  const filterCloseButtonRef = useRef<HTMLButtonElement>(null)

  const selectedCategoryName = categories.find(
    (category) => category.id === selectedCategory,
  )?.name
  const isEssenceCategorySelected = isEssenceCategoryName(selectedCategoryName)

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
    if (!selectedCategory || !isEssenceCategorySelected) return
    let isCurrent = true

    void getPublicBrandsForCategory(selectedCategory)
      .then((loadedBrands) => {
        if (isCurrent) setCategoryBrands(loadedBrands)
      })
      .catch((error) => {
        if (!isCurrent) return
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar as marcas de essências.',
        )
      })

    return () => {
      isCurrent = false
    }
  }, [isEssenceCategorySelected, selectedCategory])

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

  useEffect(() => {
    if (!isFiltersOpen) {
      return
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsFiltersOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    filterCloseButtonRef.current?.focus()

    return () => {
      window.removeEventListener('keydown', handleEscape)
      document.body.style.overflow = previousOverflow
    }
  }, [isFiltersOpen])

  const visiblePages = useMemo(
    () => getVisiblePages(currentPage, totalPages),
    [currentPage, totalPages],
  )

  const activeFilterCount = [
    selectedCategory,
    selectedBrand,
    selectedSaleUnit !== 'all' ? selectedSaleUnit : '',
  ].filter(Boolean).length

  const selectedBrandName =
    brands.find(
      (brand) => brand.id === selectedBrand,
    )?.name

  const selectedSaleUnitName =
    saleUnitOptions.find(
      (option) => option.value === selectedSaleUnit,
    )?.label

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

  const hasActiveFilters =
    Boolean(currentSearch) ||
    activeFilterCount > 0

  function clearFilters() {
    setSearchInput('')
    setSearchParams({
      pagina: '1',
    })
  }

  function closeFilters() {
    setIsFiltersOpen(false)
  }

  const filtersContent = (
    <>
      <div className="k3-catalog-filters__group">
        <span className="k3-catalog-filters__label">
          Categoria
        </span>

        <div className="k3-catalog-filter-options">
          <button
            type="button"
            className={
              selectedCategory === ''
                ? 'is-active'
                : undefined
            }
            aria-pressed={selectedCategory === ''}
            onClick={() =>
              updateFilter('categoria', '')
            }
          >
            Todas
          </button>

          {categories.map((category) => (
            <button
              type="button"
              key={category.id}
              className={
                selectedCategory === category.id
                  ? 'is-active'
                  : undefined
              }
              aria-pressed={
                selectedCategory === category.id
              }
              onClick={() =>
                updateFilter(
                  'categoria',
                  category.id,
                )
              }
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div className="k3-catalog-filters__group">
        <label htmlFor="catalog-brand">
          Marca
        </label>

        <select
          id="catalog-brand"
          className="k3-select"
          value={selectedBrand}
          onChange={handleBrandChange}
        >
          <option value="">Todas as marcas</option>

          {brands.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </select>
      </div>

      <div className="k3-catalog-filters__group">
        <label htmlFor="sale-unit">
          Forma de venda
        </label>

        <select
          id="sale-unit"
          className="k3-select"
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

      {hasActiveFilters && (
        <button
          className="k3-catalog-filters__clear"
          type="button"
          onClick={clearFilters}
        >
          Limpar todos os filtros
        </button>
      )}
    </>
  )

  return (
    <section
      className="k3-catalog"
      id="catalogo"
    >
      <div className="k3-container">
        <header className="k3-catalog__editorial-heading">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </header>
        <div className="k3-catalog__search-row">
          <div className="k3-catalog__search">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
            >
              <circle
                cx="10.8"
                cy="10.8"
                r="6.2"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />

              <path
                d="m15.4 15.4 4.1 4.1"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.8"
              />
            </svg>

            <label
              className="k3-visually-hidden"
              htmlFor="catalog-search"
            >
              Buscar produtos
            </label>

            <input
              id="catalog-search"
              type="search"
              placeholder="Buscar produto, marca ou referência"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
            />
          </div>

          <button
            className="k3-catalog__filter-trigger"
            type="button"
            aria-expanded={isFiltersOpen}
            aria-controls="k3-catalog-mobile-filters"
            onClick={() =>
              setIsFiltersOpen(true)
            }
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
            >
              <path
                d="M4 7h16M7 12h10M10 17h4"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.8"
              />
            </svg>

            <span>Filtros</span>

            {activeFilterCount > 0 && (
              <strong aria-label={`${activeFilterCount} filtros ativos`}>
                {activeFilterCount}
              </strong>
            )}
          </button>
        </div>

        {(selectedCategoryName ||
          selectedBrandName ||
          selectedSaleUnit !== 'all') && (
          <div
            className="k3-catalog__active-filters"
            aria-label="Filtros ativos"
          >
            {selectedCategoryName && (
              <button
                type="button"
                onClick={() =>
                  updateFilter('categoria', '')
                }
              >
                {selectedCategoryName}
                <span aria-hidden="true">×</span>
              </button>
            )}

            {selectedBrandName && (
              <button
                type="button"
                onClick={() =>
                  updateFilter('marca', '')
                }
              >
                {selectedBrandName}
                <span aria-hidden="true">×</span>
              </button>
            )}

            {selectedSaleUnit !== 'all' && (
              <button
                type="button"
                onClick={() =>
                  updateFilter('venda', 'all')
                }
              >
                {selectedSaleUnitName}
                <span aria-hidden="true">×</span>
              </button>
            )}
          </div>
        )}

        {isEssenceCategorySelected && categoryBrands.length > 0 && (
          <div className="k3-essence-brand-filters" aria-label="Filtrar essências por marca">
            <span>Marcas de essências</span>
            <div>
              <button
                type="button"
                className={!selectedBrand ? 'is-active' : undefined}
                aria-pressed={!selectedBrand}
                onClick={() => updateFilter('marca', '')}
              >
                Todas
              </button>

              {categoryBrands.map((brand) => (
                <button
                  type="button"
                  key={brand.id}
                  className={selectedBrand === brand.id ? 'is-active' : undefined}
                  aria-pressed={selectedBrand === brand.id}
                  onClick={() => updateFilter('marca', brand.id)}
                >
                  {brand.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="k3-catalog__layout">
          <aside
            className="k3-catalog__desktop-filters"
            aria-label="Filtros do catálogo"
          >
            <div className="k3-catalog-filters__heading">
              <strong>Filtrar produtos</strong>

              {activeFilterCount > 0 && (
                <span>{activeFilterCount}</span>
              )}
            </div>

            {filtersContent}
          </aside>

          <div className="k3-catalog__content">
            <div className="k3-catalog__results">
              <p aria-live="polite">
                {status === 'success'
                  ? `${totalProducts.toLocaleString(
                      'pt-BR',
                    )} ${
                      totalProducts === 1
                        ? 'produto'
                        : 'produtos'
                    }`
                  : 'Carregando produtos…'}
              </p>

              {status === 'success' &&
                totalProducts > 0 && (
                  <span>
                    Página {currentPage} de {totalPages}
                  </span>
                )}
            </div>

            {status === 'loading' && (
              <div
                className="k3-catalog-skeleton-grid"
                role="status"
                aria-label="Carregando produtos"
              >
                {Array.from({ length: 8 }).map(
                  (_, index) => (
                    <div
                      className="k3-catalog-skeleton"
                      key={index}
                      aria-hidden="true"
                    >
                      <div />
                      <span />
                      <strong />
                      <i />
                    </div>
                  ),
                )}
              </div>
            )}

            {status === 'error' && (
              <div
                className="k3-catalog__error"
                role="alert"
              >
                <strong>
                  Não foi possível carregar o catálogo.
                </strong>

                <p>
                  {navigator.onLine
                    ? errorMessage
                    : 'Conexão necessária para carregar produtos e filtros.'}
                </p>
              </div>
            )}

            {status === 'success' && (
              <>
                {products.length === 0 ? (
                  <div className="k3-catalog__empty">
                    <strong>
                      Nenhum produto encontrado.
                    </strong>

                    <p>
                      Tente alterar a busca ou remover
                      algum filtro.
                    </p>

                    {hasActiveFilters && (
                      <button
                        className="k3-button k3-button--secondary"
                        type="button"
                        onClick={clearFilters}
                      >
                        Limpar filtros
                      </button>
                    )}
                  </div>
                ) : (
                  <ProductGrid
                    products={products}
                    onAddToCart={addItem}
                  />
                )}

                {totalProducts > 0 &&
                  totalPages > 1 && (
                    <nav
                      className="k3-catalog-pagination"
                      aria-label="Paginação do catálogo"
                    >
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        aria-label="Página anterior"
                        onClick={() =>
                          goToPage(currentPage - 1)
                        }
                      >
                        ←
                      </button>

                      <div>
                        {visiblePages.map((page) => (
                          <button
                            type="button"
                            key={page}
                            className={
                              page === currentPage
                                ? 'is-active'
                                : undefined
                            }
                            aria-current={
                              page === currentPage
                                ? 'page'
                                : undefined
                            }
                            onClick={() =>
                              goToPage(page)
                            }
                          >
                            {page}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={
                          currentPage >= totalPages
                        }
                        aria-label="Próxima página"
                        onClick={() =>
                          goToPage(currentPage + 1)
                        }
                      >
                        →
                      </button>
                    </nav>
                  )}
              </>
            )}
          </div>
        </div>
      </div>

      <div
        id="k3-catalog-mobile-filters"
        className={`k3-catalog-drawer${
          isFiltersOpen
            ? ' k3-catalog-drawer--open'
            : ''
        }`}
        aria-hidden={!isFiltersOpen}
      >
        <button
          className="k3-catalog-drawer__backdrop"
          type="button"
          aria-label="Fechar filtros"
          onClick={closeFilters}
        />

        <div
          className="k3-catalog-drawer__panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="k3-filter-title"
        >
          <header>
            <div>
              <span>Catálogo</span>
              <strong id="k3-filter-title">
                Filtrar produtos
              </strong>
            </div>

            <button
              ref={filterCloseButtonRef}
              type="button"
              aria-label="Fechar filtros"
              onClick={closeFilters}
            >
              ×
            </button>
          </header>

          <div className="k3-catalog-drawer__body">
            {filtersContent}
          </div>

          <footer>
            <button
              className="k3-button k3-button--primary"
              type="button"
              onClick={closeFilters}
            >
              Ver {totalProducts.toLocaleString('pt-BR')}{' '}
              {totalProducts === 1
                ? 'produto'
                : 'produtos'}
            </button>
          </footer>
        </div>
      </div>
    </section>
  )
}
