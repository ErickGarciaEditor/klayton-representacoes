import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import {
  Link,
  useNavigate,
  useParams,
} from 'react-router'
import {
  getAdminProductById,
  getAdminProductOptions,
  updateAdminProduct,
  type AdminProductFormData,
  type AdminSelectOption,
} from '../../services/adminProducts'
import type { SaleUnit } from '../../types/catalog'
import { useAuth } from '../../auth/useAuth'
import { AdminProductImages } from '../../components/admin/AdminProductImages'

type LoadingState = 'loading' | 'success' | 'error'

const saleUnitOptions: Array<{
  value: SaleUnit
  label: string
}> = [
  { value: 'unit', label: 'Unidade' },
  { value: 'package', label: 'Pacote' },
  { value: 'pack', label: 'Pack' },
  { value: 'box', label: 'Caixa' },
  { value: 'bundle', label: 'Fardo' },
  { value: 'kit', label: 'Kit' },
  { value: 'other', label: 'Outra forma' },
]

export function AdminProductEdit() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()

  const [product, setProduct] =
    useState<AdminProductFormData | null>(null)
  const [brands, setBrands] =
    useState<AdminSelectOption[]>([])
  const [categories, setCategories] =
    useState<AdminSelectOption[]>([])

  const [status, setStatus] =
    useState<LoadingState>('loading')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    let isCurrent = true

    async function loadProduct() {
      if (!productId) {
        setErrorMessage('Identificador do produto ausente.')
        setStatus('error')
        return
      }

      try {
        const [loadedProduct, options] =
          await Promise.all([
            getAdminProductById(productId),
            getAdminProductOptions(),
          ])

        if (!isCurrent) {
          return
        }

        setProduct(loadedProduct)
        setBrands(options.brands)
        setCategories(options.categories)
        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar o produto.',
        )
        setStatus('error')
      }
    }

    void loadProduct()

    return () => {
      isCurrent = false
    }
  }, [productId])

  function updateField<K extends keyof AdminProductFormData>(
    field: K,
    value: AdminProductFormData[K],
  ) {
    setProduct((currentProduct) =>
      currentProduct
        ? {
            ...currentProduct,
            [field]: value,
          }
        : currentProduct,
    )
  }

  function handleTextField(
    field: keyof AdminProductFormData,
  ) {
    return (
      event:
        | ChangeEvent<HTMLInputElement>
        | ChangeEvent<HTMLSelectElement>,
    ) => {
      updateField(
        field,
        event.target.value as never,
      )
    }
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (!product) {
      return
    }

    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)

    try {
      await updateAdminProduct(product)
      setSuccessMessage('Produto salvo com sucesso.')
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar o produto.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Klayton Representações</p>
          <h1>Editar produto</h1>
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
              <h2>Informações do produto</h2>
              <p>
                Revise os dados comerciais antes de salvar.
              </p>
            </div>

            <button
              className="button button--secondary"
              type="button"
              onClick={() => navigate('/admin/produtos')}
            >
              Voltar
            </button>
          </header>

          {status === 'loading' && (
            <div
              className="admin-dashboard__feedback"
              role="status"
            >
              Carregando produto…
            </div>
          )}

          {status === 'error' && (
            <div
              className="admin-dashboard__feedback admin-dashboard__feedback--error"
              role="alert"
            >
              <strong>Não foi possível abrir o produto.</strong>
              <span>{errorMessage}</span>
            </div>
          )}

          {status === 'success' && product && (
            <form
              className="admin-product-form"
              onSubmit={handleSubmit}
            >
              <div className="admin-product-form__grid">
                <div className="admin-field admin-field--wide">
                  <label htmlFor="product-name">
                    Nome do produto
                  </label>

                  <input
                    id="product-name"
                    type="text"
                    required
                    value={product.name}
                    onChange={handleTextField('name')}
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="product-sku">
                    Referência/SKU
                  </label>

                  <input
                    id="product-sku"
                    type="text"
                    value={product.sku}
                    onChange={handleTextField('sku')}
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="product-variant">
                    Variação ou subcategoria
                  </label>

                  <input
                    id="product-variant"
                    type="text"
                    value={product.variant}
                    onChange={handleTextField('variant')}
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="product-brand">
                    Marca
                  </label>

                  <select
                    id="product-brand"
                    value={product.brandId}
                    onChange={handleTextField('brandId')}
                  >
                    <option value="">Não informada</option>

                    {brands.map((brand) => (
                      <option key={brand.id} value={brand.id}>
                        {brand.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-field">
                  <label htmlFor="product-category">
                    Categoria
                  </label>

                  <select
                    id="product-category"
                    value={product.categoryId}
                    onChange={handleTextField('categoryId')}
                  >
                    <option value="">Não informada</option>

                    {categories.map((category) => (
                      <option
                        key={category.id}
                        value={category.id}
                      >
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-field">
                  <label htmlFor="product-sale-unit">
                    Forma de venda
                  </label>

                  <select
                    id="product-sale-unit"
                    value={product.saleUnit}
                    onChange={(event) =>
                      updateField(
                        'saleUnit',
                        event.target.value as SaleUnit,
                      )
                    }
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

                {product.saleUnit === 'other' && (
                  <div className="admin-field">
                    <label htmlFor="product-custom-unit">
                      Forma personalizada
                    </label>

                    <input
                      id="product-custom-unit"
                      type="text"
                      required
                      value={product.customSaleUnit}
                      onChange={handleTextField(
                        'customSaleUnit',
                      )}
                    />
                  </div>
                )}

                <div className="admin-field">
                  <label htmlFor="product-package-units">
                    Conteúdo da embalagem
                  </label>

                  <input
                    id="product-package-units"
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={product.unitsPerPackage}
                    onChange={handleTextField(
                      'unitsPerPackage',
                    )}
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="product-minimum">
                    Quantidade mínima
                  </label>

                  <input
                    id="product-minimum"
                    type="number"
                    min="1"
                    required
                    inputMode="numeric"
                    value={product.minimumQuantity}
                    onChange={handleTextField(
                      'minimumQuantity',
                    )}
                  />
                </div>

                <div className="admin-field">
                  <label htmlFor="product-price-mode">
                    Exibição do preço
                  </label>

                  <select
                    id="product-price-mode"
                    value={product.priceMode}
                    onChange={(event) =>
                      updateField(
                        'priceMode',
                        event.target.value as
                          | 'visible'
                          | 'on_request',
                      )
                    }
                  >
                    <option value="on_request">
                      Preço sob consulta
                    </option>
                    <option value="visible">
                      Mostrar preço
                    </option>
                  </select>
                </div>

                {product.priceMode === 'visible' && (
                  <div className="admin-field">
                    <label htmlFor="product-price">
                      Preço em reais
                    </label>

                    <input
                      id="product-price"
                      type="text"
                      inputMode="decimal"
                      placeholder="59,00"
                      required
                      value={product.priceInReais}
                      onChange={handleTextField(
                        'priceInReais',
                      )}
                    />
                  </div>
                )}
              </div>

              <fieldset className="admin-product-form__checks">
                <legend>Estado comercial</legend>

                <label>
                  <input
                    type="checkbox"
                    checked={product.available}
                    onChange={(event) =>
                      updateField(
                        'available',
                        event.target.checked,
                      )
                    }
                  />
                  Disponível para solicitação
                </label>

                <label>
                  <input
                    type="checkbox"
                    checked={product.published}
                    onChange={(event) =>
                      updateField(
                        'published',
                        event.target.checked,
                      )
                    }
                  />
                  Publicado no site
                </label>

                <label>
                  <input
                    type="checkbox"
                    checked={product.featured}
                    onChange={(event) =>
                      updateField(
                        'featured',
                        event.target.checked,
                      )
                    }
                  />
                  Produto em destaque
                </label>

                <label>
                  <input
                    type="checkbox"
                    checked={product.isNew}
                    onChange={(event) =>
                      updateField(
                        'isNew',
                        event.target.checked,
                      )
                    }
                  />
                  Marcar como novidade
                </label>
              </fieldset>

              {errorMessage && (
                <div
                  className="admin-dashboard__feedback admin-dashboard__feedback--error"
                  role="alert"
                >
                  <strong>Não foi possível salvar.</strong>
                  <span>{errorMessage}</span>
                </div>
              )}

              {successMessage && (
                <div
                  className="admin-product-form__success"
                  role="status"
                >
                  {successMessage}
                </div>
              )}

              <AdminProductImages
                productId={product.id}
                productName={product.name}
              />

              <div className="admin-product-form__actions">
                <button
                  className="button button--secondary"
                  type="button"
                  onClick={() =>
                    navigate('/admin/produtos')
                  }
                >
                  Cancelar
                </button>

                <button
                  className="button button--primary"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving ? 'Salvando…' : 'Salvar alterações'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
