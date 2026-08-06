import type { ChangeEvent } from 'react'
import type { AdminProductStatus } from '../../../services/adminProducts'

interface AdminProductsToolbarProps {
  searchValue: string
  publicationFilter: AdminProductStatus
  onSearchChange: (value: string) => void
  onPublicationFilterChange: (
    event: ChangeEvent<HTMLSelectElement>,
  ) => void
}

export function AdminProductsToolbar({
  searchValue,
  publicationFilter,
  onSearchChange,
  onPublicationFilterChange,
}: AdminProductsToolbarProps) {
  return (
    <section
      className="admin-products-v2__toolbar"
      aria-label="Filtros dos produtos"
    >
      <div className="admin-products-v2__search">
        <label htmlFor="admin-product-search">
          Buscar produto
        </label>

        <div>
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="18"
            height="18"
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
            id="admin-product-search"
            type="search"
            placeholder="Nome ou referência"
            value={searchValue}
            onChange={(event) =>
              onSearchChange(event.target.value)
            }
          />
        </div>
      </div>

      <div className="admin-products-v2__filter">
        <label htmlFor="admin-publication-filter">
          Status
        </label>

        <select
          id="admin-publication-filter"
          value={publicationFilter}
          onChange={onPublicationFilterChange}
        >
          <option value="all">Todos os ativos</option>
          <option value="published">Publicados</option>
          <option value="draft">Não publicados</option>
          <option value="archived">Arquivados</option>
        </select>
      </div>
    </section>
  )
}
