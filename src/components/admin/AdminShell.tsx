import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useAuth } from '../../auth/useAuth'
import { usePwaExperience } from '../system/PwaExperienceContext'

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
    icon: 'home',
  },
  {
    label: 'Produtos',
    to: '/admin/produtos',
    end: false,
    icon: 'products',
  },
  {
    label: 'Importações',
    to: '/admin/importacoes',
    end: true,
    icon: 'imports',
  },
  {
    label: 'Pedidos',
    to: '/admin/pedidos',
    end: true,
    icon: 'orders',
  },
  {
    label: 'Personalizar',
    to: '/admin/site',
    end: false,
    icon: 'site',
  },
] as const

interface AdminNavigationIconProps {
  name: (typeof navigationItems)[number]['icon']
}

function AdminNavigationIcon({
  name,
}: AdminNavigationIconProps | { name: 'install' }) {
  if (name === 'home') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path
          d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4v-9.5Z"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />
      </svg>
    )
  }

  if (name === 'products') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <rect
          x="4"
          y="5"
          width="16"
          height="14"
          rx="2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        />

        <path
          d="M8 9h8M8 13h8M8 17h5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.7"
        />
      </svg>
    )
  }

  if (name === 'orders') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path
          d="M7 4h10l2 4v12H5V8l2-4Z"
          fill="none"
          stroke="currentColor"
          strokeLinejoin="round"
          strokeWidth="1.7"
        />

        <path
          d="M9 11h6M9 15h4"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.7"
        />
      </svg>
    )
  }

  if (name === 'install') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="M12 4v10m0 0-4-4m4 4 4-4M5 17v3h14v-3" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
      </svg>
    )
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path
        d="M12 4v11m0 0-4-4m4 4 4-4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />

      <path
        d="M5 17v3h14v-3"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
    </svg>
  )
}

export function AdminShell({
  eyebrow = 'Administração',
  title,
  description,
  action,
  children,
}: AdminShellProps) {
  const { user, signOut } = useAuth()
  const { isInstalled, openInstallDialog } = usePwaExperience()

  const userInitial =
    user?.email?.charAt(0).toUpperCase() ?? 'A'

  return (
    <div className="admin-shell-v2">
      <aside className="admin-shell-v2__sidebar">
        <div className="admin-shell-v2__brand">
          <Link
            to="/admin/dashboard"
            aria-label="Klayton Representações — painel administrativo"
          >
            <span className="admin-shell-v2__brand-copy">
              <strong>Klayton</strong>
              <small>Admin</small>
            </span>
          </Link>
        </div>

        <div className="admin-shell-v2__navigation-group">
          <span className="admin-shell-v2__navigation-label">
            Operação
          </span>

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
                <AdminNavigationIcon name={item.icon} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="admin-shell-v2__sidebar-footer">
          {!isInstalled && (
            <button className="admin-shell-v2__install" type="button" onClick={openInstallDialog}>
              <AdminNavigationIcon name="install" />
              <span>Instalar app</span>
            </button>
          )}
          <Link
            to="/"
            target="_blank"
            rel="noreferrer"
          >
            <span>Ver site público</span>
            <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </aside>

      <div className="admin-shell-v2__main">
        <header className="admin-shell-v2__topbar">
          <Link className="admin-shell-v2__mobile-brand" to="/admin/dashboard">
            <strong>Klayton</strong>
            <small>Admin</small>
          </Link>

          <div className="admin-shell-v2__topbar-context">
            <span>Norte do Paraná</span>
          </div>

          <div className="admin-shell-v2__account">
            <div className="admin-shell-v2__user">
              <span aria-hidden="true">
                {userInitial}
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
          </div>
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

      <nav className="admin-shell-v2__mobile-nav" aria-label="Navegação administrativa mobile">
        {navigationItems.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}>
            <AdminNavigationIcon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
        {!isInstalled && (
          <button className="admin-shell-v2__mobile-install" type="button" onClick={openInstallDialog}>
            <AdminNavigationIcon name="install" />
            <span>Instalar app</span>
          </button>
        )}
      </nav>
    </div>
  )
}
