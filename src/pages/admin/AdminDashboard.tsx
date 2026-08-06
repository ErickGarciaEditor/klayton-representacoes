import { Link } from 'react-router'
import { useEffect, useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import {
  getAdminDashboardStats,
  type AdminDashboardStats,
} from '../../services/admin'

type LoadingState = 'loading' | 'success' | 'error'

const initialStats: AdminDashboardStats = {
  totalProducts: 0,
  publishedProducts: 0,
  draftProducts: 0,
  categories: 0,
  brands: 0,
  orders: 0,
}

export function AdminDashboard() {
  const { user, signOut } = useAuth()
  const [stats, setStats] =
    useState<AdminDashboardStats>(initialStats)
  const [status, setStatus] =
    useState<LoadingState>('loading')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadStats() {
      try {
        const result = await getAdminDashboardStats()

        if (!isCurrent) {
          return
        }

        setStats(result)
        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Não foi possível carregar o painel.',
        )
        setStatus('error')
      }
    }

    void loadStats()

    return () => {
      isCurrent = false
    }
  }, [])

  const dashboardCards = [
    {
      label: 'Produtos',
      value: stats.totalProducts,
      description: 'Total cadastrado no catálogo.',
    },
    {
      label: 'Publicados',
      value: stats.publishedProducts,
      description: 'Visíveis no site público.',
    },
    {
      label: 'Não publicados',
      value: stats.draftProducts,
      description: 'Disponíveis apenas no painel.',
    },
    {
      label: 'Categorias',
      value: stats.categories,
      description: 'Estrutura atual do catálogo.',
    },
    {
      label: 'Marcas',
      value: stats.brands,
      description: 'Marcas cadastradas no banco.',
    },
    {
      label: 'Solicitações',
      value: stats.orders,
      description: 'Pedidos registrados no sistema.',
    },
  ]

  return (
    <main className="admin-dashboard">
      <header className="admin-dashboard__header">
        <div>
          <p className="eyebrow">Klayton Representações</p>
          <h1>Painel administrativo</h1>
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
            <a
              className="admin-sidebar__link admin-sidebar__link--active"
              href="/admin/dashboard"
            >
              Visão geral
            </a>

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
              className="admin-sidebar__link"
              to="/admin/pedidos"
            >
              Pedidos
            </Link>
          </nav>

          <p className="admin-sidebar__note">
            As próximas áreas serão liberadas por etapas.
          </p>
        </aside>

        <section className="admin-dashboard__content">
          <header className="admin-dashboard__section-heading">
            <div>
              <p className="eyebrow">Visão geral</p>
              <h2>Resumo do catálogo</h2>
            </div>

            <a className="button button--secondary" href="/">
              Ver site público
            </a>
          </header>

          {status === 'loading' && (
            <div className="admin-dashboard__feedback" role="status">
              Carregando indicadores…
            </div>
          )}

          {status === 'error' && (
            <div
              className="admin-dashboard__feedback admin-dashboard__feedback--error"
              role="alert"
            >
              <strong>Não foi possível carregar o painel.</strong>
              <span>{errorMessage}</span>
            </div>
          )}

          {status === 'success' && (
            <div className="admin-stats">
              {dashboardCards.map((card) => (
                <article className="admin-stat" key={card.label}>
                  <span className="admin-stat__label">
                    {card.label}
                  </span>

                  <strong className="admin-stat__value">
                    {card.value.toLocaleString('pt-BR')}
                  </strong>

                  <p>{card.description}</p>
                </article>
              ))}
            </div>
          )}

          <section className="admin-next-step">
            <p className="eyebrow">Próxima etapa</p>
            <h2>Gestão de produtos</h2>
            <p>
              O próximo módulo permitirá pesquisar, editar, publicar,
              despublicar e cadastrar novos produtos.
            </p>
          </section>
        </section>
      </div>
    </main>
  )
}
