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

  const [shareFeedback, setShareFeedback] =
    useState<'idle' | 'copied' | 'shared' | 'error'>('idle')

  function getCatalogUrl(): string {
    return new URL('/catalogo', window.location.origin).href
  }

  async function copyCatalogUrl(): Promise<boolean> {
    const catalogUrl = getCatalogUrl()

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(catalogUrl)
      } else {
        const temporaryInput = document.createElement('textarea')
        temporaryInput.value = catalogUrl
        temporaryInput.setAttribute('readonly', '')
        temporaryInput.style.position = 'fixed'
        temporaryInput.style.opacity = '0'
        document.body.append(temporaryInput)
        temporaryInput.select()
        const copied = document.execCommand('copy')
        temporaryInput.remove()

        if (!copied) {
          throw new Error('A cópia não foi autorizada pelo navegador.')
        }
      }

      setShareFeedback('copied')
      return true
    } catch {
      setShareFeedback('error')
      return false
    }
  }

  async function shareCatalog() {
    const catalogUrl = getCatalogUrl()

    if (!navigator.share) {
      await copyCatalogUrl()
      return
    }

    try {
      await navigator.share({
        title: 'Catálogo Klayton Representações',
        text: 'Confira o catálogo de produtos da Klayton Representações.',
        url: catalogUrl,
      })
      setShareFeedback('shared')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setShareFeedback('idle')
        return
      }

      setShareFeedback('error')
    }
  }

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
      label: 'Produtos',
      value: stats.totalProducts,
      helper: 'Total no catálogo',
      icon: '□',
    },
    {
      label: 'Publicados',
      value: stats.publishedProducts,
      helper: 'Visíveis para clientes',
      icon: '◎',
    },
    {
      label: 'Marcas',
      value: stats.brands,
      helper: 'Marcas cadastradas',
      icon: '◇',
    },
    {
      label: 'Solicitações',
      value: stats.orders,
      helper: 'Solicitações recebidas',
      icon: '⌑',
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
                <i aria-hidden="true">{card.icon}</i>
                <div><span>{card.label}</span><strong>{card.value.toLocaleString('pt-BR')}</strong><p>{card.helper}</p></div>
              </article>
            ))}
          </section>

          <section className="admin-v2-catalog-status">
            <div>
              <p>Catálogo</p>
              <h2>Status de publicação</h2>
              <span>{stats.publishedProducts.toLocaleString('pt-BR')} de {stats.totalProducts.toLocaleString('pt-BR')} produtos publicados</span>
            </div>
            <strong>{stats.totalProducts > 0 ? Math.round((stats.publishedProducts / stats.totalProducts) * 100) : 0}% publicado</strong>
            <div className="admin-v2-catalog-status__bar"><span style={{ width: `${stats.totalProducts > 0 ? (stats.publishedProducts / stats.totalProducts) * 100 : 0}%` }} /></div>
          </section>

          <section
            className="admin-catalog-share"
            aria-labelledby="admin-catalog-share-title"
          >
            <div>
              <p className="eyebrow">Atendimento</p>
              <h2 id="admin-catalog-share-title">
                Compartilhe o catálogo com seus clientes
              </h2>
              <span>
                Envie o catálogo público pelo WhatsApp ou copie o link.
              </span>
            </div>

            <div className="admin-catalog-share__actions">
              <button
                type="button"
                onClick={() => void copyCatalogUrl()}
              >
                Copiar link do catálogo
              </button>

              <a
                href="/catalogo"
                target="_blank"
                rel="noreferrer"
              >
                Abrir catálogo
              </a>

              <button
                className="admin-catalog-share__primary"
                type="button"
                onClick={() => void shareCatalog()}
              >
                Compartilhar catálogo
              </button>
            </div>

            <p
              className={`admin-catalog-share__feedback admin-catalog-share__feedback--${shareFeedback}`}
              role={shareFeedback === 'error' ? 'alert' : 'status'}
              aria-live="polite"
            >
              {shareFeedback === 'copied'
                ? 'Link copiado.'
                : shareFeedback === 'shared'
                  ? 'Catálogo compartilhado.'
                  : shareFeedback === 'error'
                    ? 'Não foi possível compartilhar. Copie o endereço diretamente do catálogo.'
                    : ''}
            </p>
          </section>

          <section className="admin-v2-quick-actions">
            <header>
              <h2>Acesso rápido</h2>
            </header>

            <div className="admin-v2-quick-actions__grid">
              <Link to="/admin/produtos">
                <b aria-hidden="true">□</b>
                <strong>Gerenciar produtos</strong>
                <span>
                  Pesquisar, editar, publicar ou arquivar.
                </span>
                <i aria-hidden="true">→</i>
              </Link>

              <Link to="/admin/importacoes">
                <b aria-hidden="true">↥</b>
                <strong>Importar catálogo</strong>
                <span>
                  Adicionar produtos a partir de novos PDFs.
                </span>
                <i aria-hidden="true">→</i>
              </Link>

              <Link to="/admin/pedidos">
                <b aria-hidden="true">⌑</b>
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
