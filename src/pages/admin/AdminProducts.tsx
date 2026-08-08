import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import { Link } from 'react-router'
import { AdminShell } from '../../components/admin/AdminShell'
import { AdminProductsToolbar } from '../../components/admin/products/AdminProductsToolbar'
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
import { ProductVisual } from '../../components/catalog/ProductVisual'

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

interface AdminProductActionsProps {
  product: AdminProductListItem
  isUpdating: boolean
  onTogglePublished: (
    product: AdminProductListItem,
  ) => Promise<void>
  onArchiveOrRestore: (
    product: AdminProductListItem,
  ) => Promise<void>
}

function AdminProductActions({
  product,
  isUpdating,
  onTogglePublished,
  onArchiveOrRestore,
}: AdminProductActionsProps) {
  const menuRef = useRef<HTMLDetailsElement>(null)

  function closeMenu() {
    menuRef.current?.removeAttribute('open')
  }

  return (
    <details
      className="admin-product-menu"
      ref={menuRef}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') {
          return
        }

        event.preventDefault()
        closeMenu()
        menuRef.current
          ?.querySelector<HTMLElement>('summary')
          ?.focus()
      }}
    >
      <summary aria-label={`Ações de ${product.name}`}>
        •••
      </summary>
      <div>
        {!product.archivedAt && (
          <>
            <Link
              className="admin-product-action"
              to={`/admin/produtos/${product.id}/editar`}
              onClick={closeMenu}
            >
              Editar
            </Link>

            <button
              className="admin-product-action"
              type="button"
              disabled={isUpdating}
              onClick={() => {
                closeMenu()
                void onTogglePublished(product)
              }}
            >
              {isUpdating
                ? 'Salvando…'
                : product.published
                  ? 'Ocultar'
                  : 'Publicar'}
            </button>
          </>
        )}

        <button
          className={`admin-product-action ${product.archivedAt ? '' : 'admin-product-action--danger'}`}
          type="button"
          disabled={isUpdating}
          onClick={() => {
            closeMenu()
            void onArchiveOrRestore(product)
          }}
        >
          {isUpdating
            ? 'Salvando…'
            : product.archivedAt
              ? 'Restaurar'
              : 'Arquivar'}
        </button>
      </div>
    </details>
  )
}

export function AdminProducts() {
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
    <AdminShell
      eyebrow="Catálogo"
      title="Produtos"
      description="Pesquise, publique e organize os produtos disponíveis no site."
      action={
        <Link
          className="ds-button ds-button--primary"
          to="/admin/produtos/novo"
        >
          Novo produto
        </Link>
      }
    >

      <AdminProductsToolbar
        searchValue={searchInput}
        publicationFilter={publicationFilter}
        onSearchChange={setSearchInput}
        onPublicationFilterChange={
          handlePublicationFilter
        }
      />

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
            <>
            <div
              className="admin-products-mobile-list"
              aria-label="Lista de produtos"
            >
              {products.map((product) => (
                <article
                  className="admin-product-mobile-card"
                  key={product.id}
                >
                  <input
                    className="admin-product-mobile-card__selection"
                    type="checkbox"
                    aria-label={`Selecionar ${product.name}`}
                    checked={selectedProductIds.has(product.id)}
                    disabled={
                      product.archivedAt !== null ||
                      isBulkUpdating
                    }
                    onChange={() =>
                      handleToggleProductSelection(product.id)
                    }
                  />

                  <div className="admin-product-mobile-card__image">
                    <ProductVisual
                      product={product}
                      imageAlt=""
                      imageWidth={112}
                      imageHeight={112}
                    />
                  </div>

                  <div className="admin-product-mobile-card__content">
                    <strong title={product.name}>
                      {product.name}
                    </strong>
                    <span>
                      {product.sku
                        ? `Ref.: ${product.sku}`
                        : 'Sem referência'}
                    </span>
                    <span>{product.brand}</span>
                    <span>{product.category}</span>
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
                  </div>

                  <AdminProductActions
                    product={product}
                    isUpdating={
                      updatingProductId === product.id
                    }
                    onTogglePublished={handleTogglePublished}
                    onArchiveOrRestore={handleArchiveOrRestore}
                  />
                </article>
              ))}
            </div>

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

                      <td data-label="Produto">
                        <div className="admin-product-identity">
                          <div className="admin-product-identity__image">
                            <ProductVisual
                              product={product}
                              imageAlt=""
                              imageWidth={96}
                              imageHeight={96}
                            />
                          </div>
                          <div>
                            <strong title={product.name}>{product.name}</strong>
                            <span title={product.sku ?? undefined}>
                              {product.sku ? `Ref.: ${product.sku}` : 'Sem referência'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td data-label="Marca">{product.brand}</td>
                      <td data-label="Categoria">{product.category}</td>
                      <td data-label="Venda">{getSaleUnitText(product)}</td>
                      <td data-label="Preço">{formatPrice(product)}</td>

                      <td data-label="Status">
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

                      <td data-label="Ações">
                        <AdminProductActions
                          product={product}
                          isUpdating={
                            updatingProductId === product.id
                          }
                          onTogglePublished={handleTogglePublished}
                          onArchiveOrRestore={handleArchiveOrRestore}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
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
    </AdminShell>
  )
}
