import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth'

export function ProtectedAdminRoute() {
  const { user, isAdmin, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="admin-access-loading" aria-busy="true">
        <aside aria-hidden="true">
          <strong>Klayton</strong>
          <span>Admin</span>
        </aside>
        <main>
          <div className="admin-access-loading__bar" />
          <div className="admin-access-loading__content" role="status">
            <span>Verificando acesso administrativo…</span>
            <i />
            <i />
            <i />
          </div>
        </main>
      </div>
    )
  }

  if (!navigator.onLine) {
    return (
      <main className="admin-auth-state" role="status">
        <div>
          <h1>Conexão necessária</h1>
          <p>
            O painel administrativo depende de uma sessão e de autorização
            verificadas em tempo real. Reconecte-se para continuar.
          </p>
        </div>
      </main>
    )
  }

  if (!user) {
    return <Navigate to="/admin" replace />
  }

  if (!isAdmin) {
    return (
      <main className="admin-auth-state">
        <div>
          <h1>Acesso não autorizado</h1>
          <p>
            Este usuário está autenticado, mas não possui permissão
            administrativa.
          </p>
        </div>
      </main>
    )
  }

  return <Outlet />
}
