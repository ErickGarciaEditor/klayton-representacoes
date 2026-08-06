import {
  useEffect,
  useState,
  type ChangeEvent,
} from 'react'
import { Link } from 'react-router'
import { getSaleUnitLabel } from '../../lib/catalog'
import {
  archiveAdminProduct,
  getAdminProducts,
  restoreAdminProduct,
  setAdminProductPublished,
  setAdminProductsPublished,
  type AdminProductListItem,
  type AdminProductStatus,
} from '../../services/adminProducts'
import type { Product } from '../../types/catalog'
import { useAuth } from '../../auth/useAuth'

type LoadingState = 'loading' | 'success' | 'error'

function getSaleUnitText(product: AdminProductListItem): string {
  const compatibleProduct = {
    saleUnit: product.saleUnit,
  } as Product

  return getSaleUnitLabel(compatibleProduct)
}

function formatPrice(product: AdminProductListItem): string {
  if (
    product.priceMode === 'on_request' ||
    product.priceInCents === null
  ) {
    return 'Sob consulta'
  }

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(product.priceInCents / 100)
}

export function AdminProducts() {
  const { user, signOut } = useAuth()

  const [products, setProducts] =
    useState<AdminProductListItem[]>([])
  const [status, setStatus] =
    useState<LoadingState>('loading')
  const [errorMessage, setErrorMessage] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [publicationFilter, setPublicationFilter] =
    useState<AdminProductStatus>('all')

  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [updatingProductId, setUpdatingProductId] =
    useState<string | null>(null)

  const [selectedProductIds, setSelectedProductIds] =
    useState<Set<string>>(new Set())

  const [isBulkUpdating, setIsBulkUpdating] =
    useState(false)

  const [successMessage, setSuccessMessage] =
    useState('')

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 350)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [searchInput])

  useEffect(() => {
    let isCurrent = true

    async function loadProducts() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const result = await getAdminProducts({
          page,
          search: debouncedSearch,
          status: publicationFilter,
        })

        if (!isCurrent) {
          return
        }

        setProducts(result.products)
        setSelectedProductIds(new Set())
        setTotal(result.total)
        setTotalPages(result.totalPages)
        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar os produtos.',
        )
        setStatus('error')
      }
    }

    void loadProducts()

    return () => {
      isCurrent = false
    }
  }, [
    debouncedSearch,
    page,
    publicationFilter,
    refreshKey,
  ])

  function handlePublicationFilter(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    setPublicationFilter(
      event.target.value as AdminProductStatus,
    )
    setPage(1)
  }

  async function handleArchiveOrRestore(
    product: AdminProductListItem,
  ) {
    const isArchived = product.archivedAt !== null

    const confirmed = window.confirm(
      isArchived
        ? 'Restaurar este produto? Ele voltará como não publicado.'
        : 'Arquivar este produto? Ele será retirado do catálogo público, mas continuará salvo no sistema.',
    )

    if (!confirmed) {
      return
    }

    setUpdatingProductId(product.id)
    setErrorMessage('')

    try {
      if (isArchived) {
        await restoreAdminProduct(product.id)
      } else {
        await archiveAdminProduct(product.id)
      }

      setRefreshKey((currentValue) => currentValue + 1)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : isArchived
            ? 'Não foi possível restaurar o produto.'
            : 'Não foi possível arquivar o produto.',
      )
    } finally {
      setUpdatingProductId(null)
    }
  }

  async function handleTogglePublished(
    product: AdminProductListItem,
  ) {
    setUpdatingProductId(product.id)
    setErrorMessage('')

    try {
      await setAdminProductPublished(
        product.id,
        !product.published,
      )

      setProducts((currentProducts) =>
        currentProducts.map((currentProduct) =>
          currentProduct.id === product.id
            ? {
                ...currentProduct,
                published: !currentProduct.published,
              }
            : currentProduct,
        ),
      )

      if (publicationFilter !== 'all') {
        setRefreshKey((currentValue) => currentValue + 1)
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível alterar o produto.',
      )
    } finally {
      setUpdatingProductId(null)
    }
  }

  const selectableProductIds = products
    .filter((product) => product.archivedAt === null)
    .map((product) => product.id)

  const allCurrentPageSelected =
    selectableProductIds.length > 0 &&
    selectableProductIds.every((productId) =>
      selectedProductIds.has(productId),
    )

  function handleToggleProductSelection(
    productId: string,
  ) {
    setSelectedProductIds((currentIds) => {
      const nextIds = new Set(currentIds)

      if (nextIds.has(productId)) {
        nextIds.delete(productId)
      } else {
        nextIds.add(productId)
      }

      return nextIds
    })

    setSuccessMessage('')
  }

  function handleToggleCurrentPageSelection() {
    setSelectedProductIds((currentIds) => {
      const nextIds = new Set(currentIds)

      if (allCurrentPageSelected) {
        selectableProductIds.forEach((productId) => {
          nextIds.delete(productId)
        })
      } else {
        selectableProductIds.forEach((productId) => {
          nextIds.add(productId)
        })
      }

      return nextIds
    })

    setSuccessMessage('')
  }

  async function handleBulkPublication(
    published: boolean,
  ) {
    const productIds = Array.from(selectedProductIds)

    if (productIds.length === 0 || isBulkUpdating) {
      return
    }

    const actionText = published
      ? 'publicar'
      : 'ocultar'

    const confirmed = window.confirm(
      `${actionText === 'publicar' ? 'Publicar' : 'Ocultar'} ${
        productIds.length
      } produto(s) selecionado(s)?`,
    )

    if (!confirmed) {
      return
    }

    setIsBulkUpdating(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await setAdminProductsPublished(
        productIds,
        published,
      )

      setProducts((currentProducts) =>
        currentProducts.map((product) =>
          selectedProductIds.has(product.id) &&
          product.archivedAt === null
            ? {
                ...product,
                published,
              }
            : product,
        ),
      )

      setSelectedProductIds(new Set())

      setSuccessMessage(
        published
          ? `${productIds.length} produto(s) publicado(s).`
          : `${productIds.length} produto(s) ocultado(s).`,
      )

      if (publicationFilter !== 'all') {
        setRefreshKey((currentValue) => currentValue + 1)
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível alterar os produtos selecionados.',
      )
    } finally {
      setIsBulkUpdating(false)
    }
  }

  return (
    <main className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Klayton Representações</p>
          <h1>Gestão de produtos</h1>
          <p>{user?.email}</p>
        </div>

        <button
          className="button button--primary"
          type="button"
          onClick={() => void signOut()}
        >
          Sair
        </button>
      </header>

      <div className="admin-dashboard__layout">
        <aside className="admin-sidebar">
          <nav aria-label="Navegação administrativa">
            <Link
              className="admin-sidebar__link"
              to="/admin/dashboard"
            >
              Visão geral
            </Link>

            <Link
              className="admin-sidebar__link admin-sidebar__link--active"
              to="/admin/produtos"
            >
              Produtos
            </Link>

            <Link
              className="admin-sidebar__link"
              to="/admin/produtos/novo"
            >
              Novo produto
            </Link>

            <Link
              className="admin-sidebar__link"
              to="/admin/importacoes"
            >
              Importar catálogo
            </Link>

            <Link
              className="admin-sidebar__link"
              to="/admin/pedidos"
            >
              Pedidos
            </Link>
          </nav>

        </aside>

        <section className="admin-dashboard__content">
          <header className="admin-products__heading">
            <div>
              <p className="eyebrow">Catálogo</p>
              <h2>Produtos cadastrados</h2>
              <p>
                Pesquise, confira e controle o que aparece no site.
              </p>
            </div>

            <Link
              className="button button--primary"
              to="/admin/produtos/novo"
            >
              Novo produto
            </Link>
          </header>

          <div className="admin-products__toolbar">
            <div className="admin-products__search">
              <label htmlFor="admin-product-search">
                Buscar produto
              </label>

              <input
                id="admin-product-search"
                type="search"
                placeholder="Nome ou referência/SKU"
                value={searchInput}
                onChange={(event) =>
                  setSearchInput(event.target.value)
                }
              />
            </div>

            <div className="admin-products__filter">
              <label htmlFor="admin-publication-filter">
                Publicação
              </label>

              <select
                id="admin-publication-filter"
                value={publicationFilter}
                onChange={handlePublicationFilter}
              >
                <option value="all">Todos ativos</option>
                <option value="published">Publicados</option>
                <option value="draft">Não publicados</option>
                <option value="archived">Arquivados</option>
              </select>
            </div>
          </div>

          {selectedProductIds.size > 0 && (
            <div
              className="admin-products__bulk-toolbar"
              role="region"
              aria-label="Ações para produtos selecionados"
            >
              <strong>
                {selectedProductIds.size} produto(s) selecionado(s)
              </strong>

              <div className="admin-products__bulk-actions">
                <button
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={() =>
                    void handleBulkPublication(true)
                  }
                >
                  {isBulkUpdating
                    ? 'Processando…'
                    : 'Publicar selecionados'}
                </button>

                <button
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={() =>
                    void handleBulkPublication(false)
                  }
                >
                  {isBulkUpdating
                    ? 'Processando…'
                    : 'Ocultar selecionados'}
                </button>

                <button
                  className="admin-products__bulk-clear"
                  type="button"
                  disabled={isBulkUpdating}
                  onClick={() =>
                    setSelectedProductIds(new Set())
                  }
                >
                  Limpar seleção
                </button>
              </div>
            </div>
          )}

          <div className="admin-products__result-summary">
            <p aria-live="polite">
              {status === 'success'
                ? `${total.toLocaleString('pt-BR')} produtos encontrados`
                : 'Consultando produtos…'}
            </p>

            <span>
              Página {page} de {totalPages}
            </span>
          </div>

          {successMessage && (
            <div
              className="admin-dashboard__feedback admin-dashboard__feedback--success"
              role="status"
            >
              {successMessage}
            </div>
          )}

          {errorMessage && (
            <div
              className="admin-dashboard__feedback admin-dashboard__feedback--error"
              role="alert"
            >
              <strong>Não foi possível concluir a operação.</strong>
              <span>{errorMessage}</span>
            </div>
          )}

          {status === 'loading' && (
            <div className="admin-dashboard__feedback" role="status">
              Carregando produtos…
            </div>
          )}

          {status === 'success' && products.length === 0 && (
            <div className="admin-dashboard__feedback">
              Nenhum produto corresponde aos filtros selecionados.
            </div>
          )}

          {status === 'success' && products.length > 0 && (
            <div className="admin-products__table-wrapper">
              <table className="admin-products__table">
                <thead>
                  <tr>
                    <th
                      className="admin-products__selection-column"
                      scope="col"
                    >
                      <input
                        type="checkbox"
                        aria-label="Selecionar todos os produtos desta página"
                        checked={allCurrentPageSelected}
                        disabled={
                          selectableProductIds.length === 0 ||
                          isBulkUpdating
                        }
                        onChange={
                          handleToggleCurrentPageSelection
                        }
                      />
                    </th>
                    <th scope="col">Produto</th>
                    <th scope="col">Marca</th>
                    <th scope="col">Categoria</th>
                    <th scope="col">Venda</th>
                    <th scope="col">Preço</th>
                    <th scope="col">Status</th>
                    <th scope="col">Ação</th>
                  </tr>
                </thead>

                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="admin-products__selection-column">
                        <input
                          type="checkbox"
                          aria-label={`Selecionar ${product.name}`}
                          checked={selectedProductIds.has(product.id)}
                          disabled={
                            product.archivedAt !== null ||
                            isBulkUpdating
                          }
                          onChange={() =>
                            handleToggleProductSelection(
                              product.id,
                            )
                          }
                        />
                      </td>

                      <td>
                        <strong>{product.name}</strong>
                        <span>
                          {product.sku
                            ? `Ref.: ${product.sku}`
                            : 'Sem referência'}
                        </span>
                      </td>

                      <td>{product.brand}</td>
                      <td>{product.category}</td>
                      <td>{getSaleUnitText(product)}</td>
                      <td>{formatPrice(product)}</td>

                      <td>
                        <span
                          className={`admin-product-status ${
                            product.archivedAt
                              ? 'admin-product-status--archived'
                              : product.published
                                ? 'admin-product-status--published'
                                : 'admin-product-status--draft'
                          }`}
                        >
                          {product.archivedAt
                            ? 'Arquivado'
                            : product.published
                              ? 'Publicado'
                              : 'Não publicado'}
                        </span>
                      </td>

                      <td>
                        <div className="admin-product-actions">
                          {!product.archivedAt && (
                            <>
                              <Link
                                className="admin-product-action"
                                to={`/admin/produtos/${product.id}/editar`}
                              >
                                Editar
                              </Link>

                              <button
                                className="admin-product-action"
                                type="button"
                                disabled={
                                  updatingProductId === product.id
                                }
                                onClick={() =>
                                  void handleTogglePublished(product)
                                }
                              >
                                {updatingProductId === product.id
                                  ? 'Salvando…'
                                  : product.published
                                    ? 'Ocultar'
                                    : 'Publicar'}
                              </button>
                            </>
                          )}

                          <button
                            className={`admin-product-action ${
                              product.archivedAt
                                ? ''
                                : 'admin-product-action--danger'
                            }`}
                            type="button"
                            disabled={
                              updatingProductId === product.id
                            }
                            onClick={() =>
                              void handleArchiveOrRestore(product)
                            }
                          >
                            {updatingProductId === product.id
                              ? 'Salvando…'
                              : product.archivedAt
                                ? 'Restaurar'
                                : 'Arquivar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <nav
            className="admin-pagination"
            aria-label="Paginação dos produtos"
          >
            <button
              type="button"
              disabled={page <= 1 || status === 'loading'}
              onClick={() =>
                setPage((currentPage) =>
                  Math.max(currentPage - 1, 1),
                )
              }
            >
              Página anterior
            </button>

            <span>
              {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={
                page >= totalPages || status === 'loading'
              }
              onClick={() =>
                setPage((currentPage) =>
                  Math.min(currentPage + 1, totalPages),
                )
              }
            >
              Próxima página
            </button>
          </nav>
        </section>
      </div>
    </main>
  )
}
