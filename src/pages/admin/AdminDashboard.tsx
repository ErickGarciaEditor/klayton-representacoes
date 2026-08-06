import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AdminShell } from '../../components/admin/AdminShell'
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
  const [stats, setStats] =
    useState<AdminDashboardStats>(initialStats)

  const [status, setStatus] =
    useState<LoadingState>('loading')

  const [errorMessage, setErrorMessage] =
    useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadStats() {
      setStatus('loading')
      setErrorMessage('')

      try {
        const result =
          await getAdminDashboardStats()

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
      label: 'Produtos cadastrados',
      value: stats.totalProducts,
      helper: 'Total salvo no catálogo.',
    },
    {
      label: 'Publicados',
      value: stats.publishedProducts,
      helper: 'Visíveis para os clientes.',
    },
    {
      label: 'Não publicados',
      value: stats.draftProducts,
      helper: 'Ocultos do site público.',
    },
    {
      label: 'Categorias',
      value: stats.categories,
      helper: 'Categorias ativas.',
    },
    {
      label: 'Marcas',
      value: stats.brands,
      helper: 'Marcas cadastradas.',
    },
    {
      label: 'Solicitações',
      value: stats.orders,
      helper: 'Pedidos recebidos.',
    },
  ]

  return (
    <AdminShell
      eyebrow="Visão geral"
      title="Painel administrativo"
      description="Acompanhe o catálogo e acesse rapidamente as principais áreas."
      action={
        <Link
          className="ds-button ds-button--primary"
          to="/admin/produtos/novo"
        >
          Novo produto
        </Link>
      }
    >
      {status === 'loading' && (
        <div
          className="admin-v2-feedback"
          role="status"
        >
          Carregando indicadores…
        </div>
      )}

      {status === 'error' && (
        <div
          className="admin-v2-feedback admin-v2-feedback--error"
          role="alert"
        >
          <strong>Não foi possível carregar o painel.</strong>
          <span>{errorMessage}</span>
        </div>
      )}

      {status === 'success' && (
        <>
          <section
            className="admin-v2-stats"
            aria-label="Indicadores do catálogo"
          >
            {dashboardCards.map((card) => (
              <article
                className="admin-v2-stat"
                key={card.label}
              >
                <span>{card.label}</span>

                <strong>
                  {card.value.toLocaleString('pt-BR')}
                </strong>

                <p>{card.helper}</p>
              </article>
            ))}
          </section>

          <section className="admin-v2-quick-actions">
            <header>
              <div>
                <p>Acesso rápido</p>
                <h2>O que você precisa fazer?</h2>
              </div>
            </header>

            <div className="admin-v2-quick-actions__grid">
              <Link to="/admin/produtos">
                <strong>Gerenciar produtos</strong>
                <span>
                  Pesquisar, editar, publicar ou arquivar.
                </span>
                <i aria-hidden="true">→</i>
              </Link>

              <Link to="/admin/importacoes">
                <strong>Importar catálogo</strong>
                <span>
                  Adicionar produtos a partir de novos PDFs.
                </span>
                <i aria-hidden="true">→</i>
              </Link>

              <Link to="/admin/pedidos">
                <strong>Ver solicitações</strong>
                <span>
                  Consultar pedidos e histórico de atendimento.
                </span>
                <i aria-hidden="true">→</i>
              </Link>
            </div>
          </section>
        </>
      )}
    </AdminShell>
  )
}
