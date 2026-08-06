import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useAuth } from '../../auth/useAuth'

interface AdminShellProps {
  eyebrow?: string
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}

const navigationItems = [
  {
    label: 'Visão geral',
    to: '/admin/dashboard',
    end: true,
  },
  {
    label: 'Produtos',
    to: '/admin/produtos',
    end: true,
  },
  {
    label: 'Novo produto',
    to: '/admin/produtos/novo',
    end: true,
  },
  {
    label: 'Importações',
    to: '/admin/importacoes',
    end: true,
  },
  {
    label: 'Pedidos',
    to: '/admin/pedidos',
    end: true,
  },
]

export function AdminShell({
  eyebrow = 'Administração',
  title,
  description,
  action,
  children,
}: AdminShellProps) {
  const { user, signOut } = useAuth()

  return (
    <div className="admin-shell-v2">
      <aside className="admin-shell-v2__sidebar">
        <div className="admin-shell-v2__brand">
          <Link
            to="/admin/dashboard"
            aria-label="Klayton Representações — painel administrativo"
          >
            <strong>Klayton</strong>
            <span>Admin</span>
          </Link>
        </div>

        <nav
          className="admin-shell-v2__navigation"
          aria-label="Navegação administrativa"
        >
          {navigationItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `admin-shell-v2__nav-link${
                  isActive
                    ? ' admin-shell-v2__nav-link--active'
                    : ''
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="admin-shell-v2__sidebar-footer">
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
          >
            Ver site público
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </aside>

      <div className="admin-shell-v2__main">
        <header className="admin-shell-v2__topbar">
          <div className="admin-shell-v2__user">
            <span aria-hidden="true">
              {user?.email?.charAt(0).toUpperCase() ?? 'A'}
            </span>

            <div>
              <strong>Administrador</strong>
              <small>{user?.email}</small>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void signOut()}
          >
            Sair
          </button>
        </header>

        <main className="admin-shell-v2__content">
          <header className="admin-shell-v2__page-header">
            <div>
              <p>{eyebrow}</p>
              <h1>{title}</h1>

              {description && (
                <span>{description}</span>
              )}
            </div>

            {action && (
              <div className="admin-shell-v2__page-action">
                {action}
              </div>
            )}
          </header>

          <div className="admin-shell-v2__page-body">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
