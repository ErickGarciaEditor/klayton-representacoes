import {
  useEffect,
  useState,
  type ChangeEvent,
} from 'react'
import { Link } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import {
  addAdminOrderNote,
  getAdminOrderHistory,
  getAdminOrders,
  getCustomerWhatsAppUrl,
  updateAdminOrderStatus,
  type AdminOrder,
  type AdminOrderHistoryEvent,
  type AdminOrderStatus,
} from '../../services/adminOrders'

type LoadingState = 'loading' | 'success' | 'error'

const statusLabels: Record<AdminOrderStatus, string> = {
  new: 'Novo',
  in_progress: 'Em andamento',
  completed: 'Concluído',
  cancelled: 'Cancelado',
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '')

  if (digits.length === 11) {
    return (
      `(${digits.slice(0, 2)}) ` +
      `${digits.slice(2, 7)}-${digits.slice(7)}`
    )
  }

  if (digits.length === 10) {
    return (
      `(${digits.slice(0, 2)}) ` +
      `${digits.slice(2, 6)}-${digits.slice(6)}`
    )
  }

  return value
}

function formatPrice(value: number | null): string {
  if (value === null) {
    return 'Sob consulta'
  }

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value / 100)
}

function getSaleUnitLabel(
  saleUnit: string,
  customSaleUnit: string | null,
): string {
  const labels: Record<string, string> = {
    unit: 'Unidade',
    package: 'Pacote',
    pack: 'Pack',
    box: 'Caixa',
    bundle: 'Fardo',
    kit: 'Kit',
    other: customSaleUnit || 'Outra forma',
  }

  return labels[saleUnit] ?? saleUnit
}

export function AdminOrders() {
  const { user, signOut } = useAuth()

  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [status, setStatus] =
    useState<LoadingState>('loading')
  const [errorMessage, setErrorMessage] = useState('')

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] =
    useState('')

  const [statusFilter, setStatusFilter] =
    useState<'all' | AdminOrderStatus>('all')

  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)

  const [selectedOrderId, setSelectedOrderId] =
    useState<string | null>(null)

  const [updatingOrderId, setUpdatingOrderId] =
    useState<string | null>(null)

  const [historyByOrderId, setHistoryByOrderId] =
    useState<Record<string, AdminOrderHistoryEvent[]>>({})

  const [loadingHistoryOrderId, setLoadingHistoryOrderId] =
    useState<string | null>(null)

  const [noteText, setNoteText] = useState('')
  const [isSavingNote, setIsSavingNote] = useState(false)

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

    async function loadOrders() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const result = await getAdminOrders({
          page,
          search: debouncedSearch,
          status: statusFilter,
        })

        if (!isCurrent) {
          return
        }

        setOrders(result.orders)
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
            : 'Não foi possível carregar os pedidos.',
        )

        setStatus('error')
      }
    }

    void loadOrders()

    return () => {
      isCurrent = false
    }
  }, [debouncedSearch, page, statusFilter])

  async function loadOrderHistory(
    orderId: string,
  ) {
    setLoadingHistoryOrderId(orderId)

    try {
      const history =
        await getAdminOrderHistory(orderId)

      setHistoryByOrderId((currentHistory) => ({
        ...currentHistory,
        [orderId]: history,
      }))
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível carregar o histórico.',
      )
    } finally {
      setLoadingHistoryOrderId(null)
    }
  }

  async function handleToggleDetails(
    orderId: string,
    isOpen: boolean,
  ) {
    if (isOpen) {
      setSelectedOrderId(null)
      setNoteText('')
      return
    }

    setSelectedOrderId(orderId)
    setNoteText('')
    await loadOrderHistory(orderId)
  }

  async function handleAddNote(
    orderId: string,
  ) {
    if (!user?.id || isSavingNote) {
      return
    }

    setIsSavingNote(true)
    setErrorMessage('')

    try {
      await addAdminOrderNote(
        orderId,
        noteText,
        user.id,
      )

      setNoteText('')
      await loadOrderHistory(orderId)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar a observação.',
      )
    } finally {
      setIsSavingNote(false)
    }
  }

  async function handleStatusChange(
    order: AdminOrder,
    nextStatus: AdminOrderStatus,
  ) {
    setUpdatingOrderId(order.id)
    setErrorMessage('')

    try {
      await updateAdminOrderStatus(
        order.id,
        nextStatus,
      )

      setOrders((currentOrders) =>
        currentOrders.map((currentOrder) =>
          currentOrder.id === order.id
            ? {
                ...currentOrder,
                status: nextStatus,
                updatedAt: new Date().toISOString(),
              }
            : currentOrder,
        ),
      )

      if (selectedOrderId === order.id) {
        await loadOrderHistory(order.id)
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível alterar o status.',
      )
    } finally {
      setUpdatingOrderId(null)
    }
  }

  function handleFilterChange(
    event: ChangeEvent<HTMLSelectElement>,
  ) {
    setStatusFilter(
      event.target.value as
        | 'all'
        | AdminOrderStatus,
    )

    setPage(1)
  }

  return (
    <main className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">
            Klayton Representações
          </p>

          <h1>Solicitações de clientes</h1>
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
              className="admin-sidebar__link admin-sidebar__link--active"
              to="/admin/pedidos"
            >
              Pedidos
            </Link>
          </nav>
        </aside>

        <section className="admin-dashboard__content">
          <header className="admin-products__heading">
            <div>
              <p className="eyebrow">Atendimento comercial</p>

              <h2>Pedidos registrados</h2>

              <p>
                Consulte os produtos solicitados e acompanhe o
                andamento do atendimento.
              </p>
            </div>
          </header>

          <div className="admin-orders-toolbar">
            <div>
              <label htmlFor="admin-order-search">
                Buscar solicitação
              </label>

              <input
                id="admin-order-search"
                type="search"
                placeholder="Código, cliente, loja, telefone ou cidade"
                value={searchInput}
                onChange={(event) =>
                  setSearchInput(event.target.value)
                }
              />
            </div>

            <div>
              <label htmlFor="admin-order-status">
                Status
              </label>

              <select
                id="admin-order-status"
                value={statusFilter}
                onChange={handleFilterChange}
              >
                <option value="all">
                  Todos os status
                </option>

                <option value="new">Novos</option>

                <option value="in_progress">
                  Em andamento
                </option>

                <option value="completed">
                  Concluídos
                </option>

                <option value="cancelled">
                  Cancelados
                </option>
              </select>
            </div>
          </div>

          <div className="admin-orders-summary">
            <strong>
              {total.toLocaleString('pt-BR')}{' '}
              {total === 1
                ? 'solicitação encontrada'
                : 'solicitações encontradas'}
            </strong>

            <span>
              Página {page} de {totalPages}
            </span>
          </div>

          {errorMessage && (
            <div
              className="admin-dashboard__feedback admin-dashboard__feedback--error"
              role="alert"
            >
              <strong>Ocorreu um problema.</strong>
              <span>{errorMessage}</span>
            </div>
          )}

          {status === 'loading' && (
            <div
              className="admin-dashboard__feedback"
              role="status"
            >
              Carregando pedidos…
            </div>
          )}

          {status === 'success' &&
            orders.length === 0 && (
              <div className="admin-dashboard__feedback">
                Nenhuma solicitação foi encontrada.
              </div>
            )}

          {status === 'success' &&
            orders.length > 0 && (
              <div className="admin-orders-list">
                {orders.map((order) => {
                  const isOpen =
                    selectedOrderId === order.id

                  return (
                    <article
                      className="admin-order-card"
                      key={order.id}
                    >
                      <div className="admin-order-card__summary">
                        <div>
                          <span className="admin-order-card__code">
                            {order.publicCode}
                          </span>

                          <strong>
                            {order.establishmentName}
                          </strong>

                          <span>
                            {order.customerName} · {order.city}
                          </span>

                          <time dateTime={order.createdAt}>
                            {formatDate(order.createdAt)}
                          </time>
                        </div>

                        <div className="admin-order-card__numbers">
                          <span>
                            {order.items.length}{' '}
                            {order.items.length === 1
                              ? 'produto'
                              : 'produtos'}
                          </span>

                          <strong>
                            {order.totalItems}{' '}
                            {order.totalItems === 1
                              ? 'item'
                              : 'itens'}
                          </strong>
                        </div>

                        <div className="admin-order-card__status">
                          <label
                            htmlFor={`order-status-${order.id}`}
                          >
                            Status
                          </label>

                          <select
                            id={`order-status-${order.id}`}
                            value={order.status}
                            disabled={
                              updatingOrderId === order.id
                            }
                            onChange={(event) =>
                              void handleStatusChange(
                                order,
                                event.target
                                  .value as AdminOrderStatus,
                              )
                            }
                          >
                            <option value="new">
                              Novo
                            </option>

                            <option value="in_progress">
                              Em andamento
                            </option>

                            <option value="completed">
                              Concluído
                            </option>

                            <option value="cancelled">
                              Cancelado
                            </option>
                          </select>

                          <span
                            className={
                              `admin-order-status ` +
                              `admin-order-status--${order.status}`
                            }
                          >
                            {statusLabels[order.status]}
                          </span>
                        </div>

                        <div className="admin-order-card__actions">
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleDetails(
                                order.id,
                                isOpen,
                              )
                            }
                          >
                            {isOpen
                              ? 'Fechar detalhes'
                              : 'Ver detalhes'}
                          </button>

                          <a
                            href={getCustomerWhatsAppUrl(
                              order.customerPhone,
                            )}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Abrir WhatsApp
                          </a>
                        </div>
                      </div>

                      {isOpen && (
                        <div className="admin-order-details">
                          <div className="admin-order-details__customer">
                            <h3>Dados do cliente</h3>

                            <dl>
                              <div>
                                <dt>Responsável</dt>
                                <dd>{order.customerName}</dd>
                              </div>

                              <div>
                                <dt>Telefone</dt>
                                <dd>
                                  {formatPhone(
                                    order.customerPhone,
                                  )}
                                </dd>
                              </div>

                              <div>
                                <dt>Estabelecimento</dt>
                                <dd>
                                  {order.establishmentName}
                                </dd>
                              </div>

                              <div>
                                <dt>Cidade</dt>
                                <dd>{order.city}</dd>
                              </div>
                            </dl>

                            {order.notes && (
                              <div className="admin-order-details__notes">
                                <strong>Observações</strong>
                                <p>{order.notes}</p>
                              </div>
                            )}
                          </div>

                          <div className="admin-order-details__products">
                            <h3>Produtos solicitados</h3>

                            <div>
                              {order.items.map((item) => (
                                <article key={item.id}>
                                  <div>
                                    <strong>
                                      {item.productName}
                                    </strong>

                                    {item.productSku && (
                                      <span>
                                        Referência:{' '}
                                        {item.productSku}
                                      </span>
                                    )}
                                  </div>

                                  <dl>
                                    <div>
                                      <dt>Venda</dt>
                                      <dd>
                                        {getSaleUnitLabel(
                                          item.saleUnit,
                                          item.customSaleUnit,
                                        )}
                                      </dd>
                                    </div>

                                    <div>
                                      <dt>Quantidade</dt>
                                      <dd>{item.quantity}</dd>
                                    </div>

                                    <div>
                                      <dt>Preço</dt>
                                      <dd>
                                        {formatPrice(
                                          item.unitPriceInCents,
                                        )}
                                      </dd>
                                    </div>
                                  </dl>
                                </article>
                              ))}
                            </div>
                          </div>

                          <section
                            className="admin-order-timeline"
                            aria-labelledby={`timeline-title-${order.id}`}
                          >
                            <header className="admin-order-timeline__header">
                              <div>
                                <h3
                                  id={`timeline-title-${order.id}`}
                                >
                                  Histórico do atendimento
                                </h3>

                                <p>
                                  Mudanças de status e observações da equipe.
                                </p>
                              </div>
                            </header>

                            {loadingHistoryOrderId === order.id && (
                              <div
                                className="admin-order-timeline__loading"
                                role="status"
                              >
                                Carregando histórico…
                              </div>
                            )}

                            {loadingHistoryOrderId !== order.id &&
                              (historyByOrderId[order.id] ?? [])
                                .length === 0 && (
                                <div className="admin-order-timeline__empty">
                                  Nenhum evento registrado.
                                </div>
                              )}

                            {(historyByOrderId[order.id] ?? [])
                              .length > 0 && (
                              <ol className="admin-order-timeline__list">
                                {(historyByOrderId[order.id] ?? [])
                                  .map((event) => (
                                    <li
                                      className={
                                        `admin-order-timeline__event ` +
                                        `admin-order-timeline__event--${event.eventType}`
                                      }
                                      key={event.id}
                                    >
                                      <div className="admin-order-timeline__marker" />

                                      <div className="admin-order-timeline__content">
                                        <strong>
                                          {event.eventType === 'order_created'
                                            ? 'Pedido criado'
                                            : event.eventType === 'status_changed'
                                              ? 'Status alterado'
                                              : 'Observação'}
                                        </strong>

                                        {event.eventType === 'status_changed' &&
                                          event.previousStatus &&
                                          event.newStatus && (
                                            <p>
                                              {statusLabels[event.previousStatus]}
                                              {' → '}
                                              {statusLabels[event.newStatus]}
                                            </p>
                                          )}

                                        {event.message && (
                                          <p>{event.message}</p>
                                        )}

                                        <div className="admin-order-timeline__meta">
                                          <time dateTime={event.createdAt}>
                                            {formatDate(event.createdAt)}
                                          </time>

                                          <span>
                                            {event.createdBy
                                              ? 'Administrador'
                                              : 'Sistema'}
                                          </span>
                                        </div>
                                      </div>
                                    </li>
                                  ))}
                              </ol>
                            )}

                            <div className="admin-order-note">
                              <label
                                htmlFor={`order-note-${order.id}`}
                              >
                                Adicionar observação
                              </label>

                              <textarea
                                id={`order-note-${order.id}`}
                                rows={4}
                                maxLength={2000}
                                placeholder="Ex.: Cliente pediu retorno amanhã às 10h."
                                value={noteText}
                                onChange={(event) =>
                                  setNoteText(event.target.value)
                                }
                              />

                              <div className="admin-order-note__footer">
                                <span>
                                  {noteText.length}/2.000 caracteres
                                </span>

                                <button
                                  className="button button--primary"
                                  type="button"
                                  disabled={
                                    isSavingNote ||
                                    noteText.trim().length < 2
                                  }
                                  onClick={() =>
                                    void handleAddNote(order.id)
                                  }
                                >
                                  {isSavingNote
                                    ? 'Salvando…'
                                    : 'Salvar observação'}
                                </button>
                              </div>
                            </div>
                          </section>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}

          {totalPages > 1 && (
            <nav
              className="admin-orders-pagination"
              aria-label="Paginação dos pedidos"
            >
              <button
                type="button"
                disabled={page <= 1}
                onClick={() =>
                  setPage((currentPage) =>
                    Math.max(currentPage - 1, 1),
                  )
                }
              >
                Anterior
              </button>

              <span>
                Página {page} de {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() =>
                  setPage((currentPage) =>
                    Math.min(
                      currentPage + 1,
                      totalPages,
                    ),
                  )
                }
              >
                Próxima
              </button>
            </nav>
          )}
        </section>
      </div>
    </main>
  )
}
