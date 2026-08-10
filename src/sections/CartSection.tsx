import {
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { Link } from 'react-router'
import { useCart } from '../context/useCart'
import {
  formatProductPrice,
  getSaleUnitLabel,
} from '../lib/catalog'
import {
  submitPublicOrder,
  type PublicOrderCustomer,
  type SubmittedPublicOrder,
} from '../services/orders'
import { ProductVisual } from '../components/catalog/ProductVisual'
import {
  getEssencePackMissingQuantity,
  getEssenceTotalQuantity,
  getProductMinimumQuantity,
  getProductQuantityStep,
  isEssenceProduct,
  isValidProductQuantity,
} from '../lib/productQuantity'

const initialCustomer: PublicOrderCustomer = {
  name: '',
  phone: '',
  establishmentName: '',
  city: '',
  notes: '',
}

function formatPhone(value: string): string {
  const digits = value
    .replace(/\D/g, '')
    .slice(0, 11)

  if (digits.length <= 2) {
    return digits
  }

  if (digits.length <= 6) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  }

  if (digits.length <= 10) {
    return (
      `(${digits.slice(0, 2)}) ` +
      `${digits.slice(2, 6)}-${digits.slice(6)}`
    )
  }

  return (
    `(${digits.slice(0, 2)}) ` +
    `${digits.slice(2, 7)}-${digits.slice(7)}`
  )
}

export function CartSection() {
  const {
    items,
    totalItems,
    removeItem,
    updateQuantity,
    clearCart,
  } = useCart()

  const [customer, setCustomer] =
    useState<PublicOrderCustomer>(initialCustomer)

  const [isSubmitting, setIsSubmitting] =
    useState(false)

  const [errorMessage, setErrorMessage] =
    useState('')

  const [submittedOrder, setSubmittedOrder] =
    useState<SubmittedPublicOrder | null>(null)

  const essenceTotal = getEssenceTotalQuantity(items)
  const missingEssenceQuantity =
    getEssencePackMissingQuantity(essenceTotal)
  const hasIncompleteEssencePack = missingEssenceQuantity > 0

  function updateCustomerField(
    field: keyof PublicOrderCustomer,
  ) {
    return (
      event:
        | ChangeEvent<HTMLInputElement>
        | ChangeEvent<HTMLTextAreaElement>,
    ) => {
      const value =
        field === 'phone'
          ? formatPhone(event.target.value)
          : event.target.value

      setCustomer((currentCustomer) => ({
        ...currentCustomer,
        [field]: value,
      }))
    }
  }

  function scrollToForm() {
    document
      .getElementById('order-form')
      ?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault()

    if (
      isSubmitting ||
      items.length === 0 ||
      hasIncompleteEssencePack
    ) {
      return
    }

    setErrorMessage('')
    setIsSubmitting(true)

    const whatsappWindow = window.open(
      'about:blank',
      '_blank',
    )

    if (whatsappWindow) {
      whatsappWindow.opener = null
      whatsappWindow.document.title =
        'Abrindo WhatsApp…'

      whatsappWindow.document.body.innerHTML =
        '<p style="font-family: sans-serif; padding: 24px">' +
        'Registrando sua solicitação…</p>'
    }

    try {
      const result = await submitPublicOrder(
        customer,
        items,
      )

      setSubmittedOrder(result)
      clearCart()

      if (whatsappWindow) {
        whatsappWindow.location.href =
          result.whatsappUrl
      }
    } catch (error) {
      whatsappWindow?.close()

      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível enviar a solicitação.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (submittedOrder) {
    return (
      <section className="cart-section">
        <div className="container">
          <div className="order-success">
            <p className="eyebrow">
              Solicitação registrada
            </p>

            <h2>Seu pedido foi preparado.</h2>

            <p>
              Código da solicitação:
              <strong>
                {' '}
                {submittedOrder.publicCode}
              </strong>
            </p>

            <p>
              O WhatsApp foi aberto com os produtos e os dados
              informados. Envie a mensagem para concluir o contato
              com o Klayton.
            </p>

            <div className="order-success__actions">
              <a
                className="button button--primary"
                href={submittedOrder.whatsappUrl}
                target="_blank"
                rel="noreferrer"
              >
                Abrir WhatsApp novamente
              </a>

              <Link
                className="button button--secondary"
                to="/catalogo"
              >
                Voltar ao catálogo
              </Link>
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="cart-section" id="sacola">
      <div className="container">
        <header className="cart-section__header">
          <div>
            <p className="eyebrow">
              Solicitação de pedido
            </p>

            <h2 className="cart-section__title">
              Revise os produtos da sua sacola.
            </h2>
          </div>

          <p className="cart-section__description">
            Ajuste as quantidades, informe os dados do
            estabelecimento e envie a solicitação para o atendimento
            comercial.
          </p>
        </header>

        {items.length === 0 ? (
          <div className="cart-empty">
            <div>
              <h3>Sua sacola está vazia</h3>

              <p>
                Acesse o catálogo e adicione os produtos que deseja
                consultar ou solicitar.
              </p>
            </div>

            <Link
              className="button button--primary"
              to="/catalogo"
            >
              Ver catálogo
            </Link>
          </div>
        ) : (
          <>
            <div className="cart-layout">
              <div className="cart-items">
                {items.map(({ product, quantity }) => {
                  const saleUnitLabel =
                    getSaleUnitLabel(product)

                  const minimumQuantity = getProductMinimumQuantity(product)
                  const quantityStep = getProductQuantityStep(product)
                  const isEssence = isEssenceProduct(product)

                  return (
                    <article
                      className="cart-item"
                      key={product.id}
                    >
                      <div className="cart-item__image">
                        <ProductVisual
                          product={product}
                          imageAlt={`Imagem do produto ${product.name}`}
                          imageWidth={160}
                          imageHeight={160}
                        />
                      </div>

                      <div className="cart-item__content">
                        <div className="cart-item__metadata">
                          <span>{product.brand}</span>
                          <span>{product.category}</span>
                        </div>

                        <h3 className="cart-item__title">
                          {product.name}
                        </h3>

                        {product.sku && (
                          <p className="cart-item__sku">
                            Referência: {product.sku}
                          </p>
                        )}

                        <div className="cart-item__commercial">
                          <span>
                            Venda por {saleUnitLabel}
                          </span>

                          <strong>
                            {formatProductPrice(product)}
                          </strong>
                        </div>

                        {minimumQuantity > 1 && (
                          <p className="cart-item__minimum">
                            Quantidade mínima:{' '}
                            {minimumQuantity}
                          </p>
                        )}
                      </div>

                      <div className="cart-item__actions">
                        <div
                          className="quantity-control"
                          aria-label={`Quantidade de ${product.name}`}
                        >
                          <button
                            type="button"
                            aria-label={`Remover ${quantityStep} ${quantityStep === 1 ? 'unidade' : 'unidades'} de ${product.name}`}
                            disabled={
                              !isEssence && quantity <= minimumQuantity
                            }
                            onClick={() => {
                              const nextQuantity = quantity - quantityStep
                              if (nextQuantity < minimumQuantity) {
                                removeItem(product.id)
                                return
                              }
                              updateQuantity(product.id, nextQuantity)
                            }}
                          >
                            −
                          </button>

                          <input
                            type="number"
                            min={minimumQuantity}
                            step={quantityStep}
                            max="999"
                            value={quantity}
                            aria-label={`Quantidade de ${product.name}`}
                            onChange={(event) => {
                              const nextQuantity = Number(
                                event.target.value,
                              )

                              if (
                                isValidProductQuantity(product, nextQuantity) &&
                                nextQuantity <= 999
                              ) {
                                updateQuantity(
                                  product.id,
                                  nextQuantity,
                                )
                              }
                            }}
                          />

                          <button
                            type="button"
                            aria-label={`Adicionar ${quantityStep} ${quantityStep === 1 ? 'unidade' : 'unidades'} de ${product.name}`}
                            disabled={quantity > 999 - quantityStep}
                            onClick={() =>
                              updateQuantity(
                                product.id,
                                Math.min(
                                  quantity + quantityStep,
                                  999 - (999 % quantityStep),
                                ),
                              )
                            }
                          >
                            +
                          </button>
                        </div>

                        <button
                          className="cart-item__remove"
                          type="button"
                          onClick={() =>
                            removeItem(product.id)
                          }
                        >
                          Remover
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>

              <aside
                className="cart-summary"
                aria-labelledby="cart-summary-title"
              >
                <p className="cart-summary__eyebrow">
                  Resumo
                </p>

                <h3 id="cart-summary-title">
                  Sua solicitação
                </h3>

                <dl className="cart-summary__data">
                  <div>
                    <dt>Produtos diferentes</dt>
                    <dd>{items.length}</dd>
                  </div>

                  <div>
                    <dt>Quantidade total</dt>
                    <dd>{totalItems}</dd>
                  </div>

                  {essenceTotal > 0 && (
                    <div>
                      <dt>Total de essências</dt>
                      <dd>{essenceTotal}</dd>
                    </div>
                  )}
                </dl>

                {essenceTotal > 0 && (
                  <div
                    className={
                      hasIncompleteEssencePack
                        ? 'cart-summary__pack-note cart-summary__pack-note--invalid'
                        : 'cart-summary__pack-note'
                    }
                    role={hasIncompleteEssencePack ? 'alert' : undefined}
                  >
                    <strong>
                      Essências são vendidas em packs de 10 unidades.
                    </strong>
                    <span>
                      {hasIncompleteEssencePack
                        ? `Adicione mais ${missingEssenceQuantity} essências para completar o próximo pack de 10 unidades.`
                        : 'Pack completo. Você pode combinar sabores e marcas em blocos de 5.'}
                    </span>
                  </div>
                )}

                <p className="cart-summary__note">
                  Os valores podem aparecer como preço sob consulta.
                  A confirmação comercial será feita pelo Klayton.
                </p>

                <button
                  className="button button--primary cart-summary__button"
                  type="button"
                  onClick={scrollToForm}
                  disabled={hasIncompleteEssencePack}
                >
                  Continuar solicitação
                </button>

                <button
                  className="cart-summary__clear"
                  type="button"
                  onClick={clearCart}
                >
                  Limpar sacola
                </button>
              </aside>
            </div>

            <form
              className="order-form"
              id="order-form"
              onSubmit={handleSubmit}
            >
              <header className="order-form__header">
                <div>
                  <p className="eyebrow">
                    Dados para atendimento
                  </p>

                  <h2>Identifique seu estabelecimento.</h2>
                </div>

                <p>
                  Esses dados serão usados somente para registrar a
                  solicitação e iniciar o atendimento comercial.
                </p>
              </header>

              <div className="order-form__grid">
                <div className="order-field">
                  <label htmlFor="customer-name">
                    Nome da pessoa responsável
                  </label>

                  <input
                    id="customer-name"
                    name="customer-name"
                    type="text"
                    autoComplete="name"
                    minLength={2}
                    maxLength={120}
                    required
                    value={customer.name}
                    onChange={updateCustomerField('name')}
                  />
                </div>

                <div className="order-field">
                  <label htmlFor="customer-phone">
                    Telefone com DDD
                  </label>

                  <input
                    id="customer-phone"
                    name="customer-phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="(43) 99999-9999"
                    minLength={14}
                    maxLength={15}
                    required
                    value={customer.phone}
                    onChange={updateCustomerField('phone')}
                  />
                </div>

                <div className="order-field">
                  <label htmlFor="establishment-name">
                    Nome do estabelecimento
                  </label>

                  <input
                    id="establishment-name"
                    name="establishment-name"
                    type="text"
                    autoComplete="organization"
                    minLength={2}
                    maxLength={160}
                    required
                    value={customer.establishmentName}
                    onChange={updateCustomerField(
                      'establishmentName',
                    )}
                  />
                </div>

                <div className="order-field">
                  <label htmlFor="customer-city">
                    Cidade
                  </label>

                  <input
                    id="customer-city"
                    name="customer-city"
                    type="text"
                    autoComplete="address-level2"
                    minLength={2}
                    maxLength={120}
                    required
                    value={customer.city}
                    onChange={updateCustomerField('city')}
                  />
                </div>

                <div className="order-field order-field--wide">
                  <label htmlFor="customer-notes">
                    Observações
                    <span> — opcional</span>
                  </label>

                  <textarea
                    id="customer-notes"
                    name="customer-notes"
                    rows={5}
                    maxLength={1000}
                    placeholder="Informe preferências, dúvidas ou outras informações necessárias."
                    value={customer.notes}
                    onChange={updateCustomerField('notes')}
                  />

                  <small>
                    {customer.notes.length}/1.000 caracteres
                  </small>
                </div>
              </div>

              {errorMessage && (
                <div
                  className="order-form__error"
                  role="alert"
                >
                  <strong>
                    Não foi possível enviar a solicitação.
                  </strong>

                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="order-form__footer">
                <p>
                  Ao enviar, a solicitação será registrada no sistema
                  e o WhatsApp será aberto com a mensagem pronta.
                </p>

                <button
                  className="button button--primary"
                  type="submit"
                  disabled={isSubmitting || hasIncompleteEssencePack}
                >
                  {isSubmitting
                    ? 'Registrando solicitação…'
                    : 'Enviar solicitação pelo WhatsApp'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </section>
  )
}
