import {
  useEffect,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { Link, useNavigate } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import {
  createAdminProduct,
  getAdminProductOptions,
  getEmptyAdminProductForm,
  type AdminProductFormData,
  type AdminSelectOption,
} from '../../services/adminProducts'
import type { SaleUnit } from '../../types/catalog'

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

type LoadingState = 'loading' | 'success' | 'error'

export function AdminProductCreate() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()

  const [product, setProduct] =
    useState<AdminProductFormData>(
      getEmptyAdminProductForm(),
    )

  const [brands, setBrands] =
    useState<AdminSelectOption[]>([])

  const [categories, setCategories] =
    useState<AdminSelectOption[]>([])

  const [status, setStatus] =
    useState<LoadingState>('loading')

  const [errorMessage, setErrorMessage] =
    useState('')

  const [isSaving, setIsSaving] =
    useState(false)

  useEffect(() => {
    let isCurrent = true

    async function loadOptions() {
      try {
        const options =
          await getAdminProductOptions()

        if (!isCurrent) {
          return
        }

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
            : 'Não foi possível carregar o formulário.',
        )

        setStatus('error')
      }
    }

    void loadOptions()

    return () => {
      isCurrent = false
    }
  }, [])

  function updateField<
    K extends keyof AdminProductFormData,
  >(
    field: K,
    value: AdminProductFormData[K],
  ) {
    setProduct((currentProduct) => ({
      ...currentProduct,
      [field]: value,
    }))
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

    if (isSaving) {
      return
    }

    setErrorMessage('')
    setIsSaving(true)

    try {
      const productId =
        await createAdminProduct(product)

      navigate(
        `/admin/produtos/${productId}/editar`,
        {
          replace: true,
        },
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível cadastrar o produto.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <main className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">
            Klayton Representações
          </p>

          <h1>Novo produto</h1>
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
              className="admin-sidebar__link"
              to="/admin/produtos"
            >
              Produtos
            </Link>

            <Link
              className="admin-sidebar__link admin-sidebar__link--active"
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
              <p className="eyebrow">
                Cadastro manual
              </p>

              <h2>Informações do produto</h2>

              <p>
                O produto será salvo como não publicado.
                Revise os dados antes de liberá-lo no site.
              </p>
            </div>

            <Link
              className="button button--secondary"
              to="/admin/produtos"
            >
              Voltar
            </Link>
          </header>

          {status === 'loading' && (
            <div
              className="admin-dashboard__feedback"
              role="status"
            >
              Preparando formulário…
            </div>
          )}

          {status === 'error' && (
            <div
              className="admin-dashboard__feedback admin-dashboard__feedback--error"
              role="alert"
            >
              <strong>
                Não foi possível abrir o cadastro.
              </strong>

              <span>{errorMessage}</span>
            </div>
          )}

          {status === 'success' && (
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
                    maxLength={200}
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
                    maxLength={120}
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
                    maxLength={160}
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
                    <option value="">
                      Não informada
                    </option>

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

                <div className="admin-field">
                  <label htmlFor="product-category">
                    Categoria
                  </label>

                  <select
                    id="product-category"
                    value={product.categoryId}
                    onChange={handleTextField(
                      'categoryId',
                    )}
                  >
                    <option value="">
                      Não informada
                    </option>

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

              <div
                className="admin-dashboard__feedback"
                role="note"
              >
                O produto será cadastrado como
                <strong> não publicado</strong>. Depois,
                revise e publique pela lista de produtos.
              </div>

              {errorMessage && (
                <div
                  className="admin-dashboard__feedback admin-dashboard__feedback--error"
                  role="alert"
                >
                  <strong>
                    Não foi possível cadastrar.
                  </strong>

                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="admin-product-form__actions">
                <Link
                  className="button button--secondary"
                  to="/admin/produtos"
                >
                  Cancelar
                </Link>

                <button
                  className="button button--primary"
                  type="submit"
                  disabled={isSaving}
                >
                  {isSaving
                    ? 'Cadastrando…'
                    : 'Cadastrar produto'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  )
}
