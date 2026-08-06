import { Navigate, Outlet } from 'react-router'
import { useAuth } from '../../auth/useAuth'

export function ProtectedAdminRoute() {
  const { user, isAdmin, isLoading } = useAuth()

  if (isLoading) {
    return (
      <main className="admin-auth-state">
        <p role="status">Verificando acesso administrativo…</p>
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
