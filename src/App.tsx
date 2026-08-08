import { lazy, Suspense } from 'react'

import { Route, Routes, useLocation } from 'react-router'
import { HomePage } from './pages/HomePage'
import { ProtectedAdminRoute } from './components/admin/ProtectedAdminRoute'
import { AdminRouteSeo } from './components/admin/AdminRouteSeo'
import { NetworkStatus } from './components/system/NetworkStatus'

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin').then(m => ({ default: m.AdminLogin })))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts').then(m => ({ default: m.AdminProducts })))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders').then(m => ({ default: m.AdminOrders })))
const AdminCatalogImports = lazy(() => import('./pages/admin/AdminCatalogImports').then(m => ({ default: m.AdminCatalogImports })))
const AdminProductEdit = lazy(() => import('./pages/admin/AdminProductEdit').then(m => ({ default: m.AdminProductEdit })))
const AdminProductCreate = lazy(() => import('./pages/admin/AdminProductCreate').then(m => ({ default: m.AdminProductCreate })))
const AdminSiteEditor = lazy(() => import('./pages/admin/AdminSiteEditor').then(m => ({ default: m.AdminSiteEditor })))
const AdminSitePreview = lazy(() => import('./pages/admin/AdminSitePreview').then(m => ({ default: m.AdminSitePreview })))
const CatalogPage = lazy(() => import('./pages/CatalogPage').then(m => ({ default: m.CatalogPage })))
const CartPage = lazy(() => import('./pages/CartPage').then(m => ({ default: m.CartPage })))
const ContactPage = lazy(() => import('./pages/ContactPage').then(m => ({ default: m.ContactPage })))

function RouteLoadingFallback() {
  const { pathname } = useLocation()

  if (pathname.startsWith('/admin')) {
    return (
      <main className="admin-route-loading" aria-busy="true">
        <span role="status">Carregando área administrativa…</span>
      </main>
    )
  }

  return <div className="public-route-loading" role="status" aria-label="Carregando página" />
}

function App() {
  return (
    <>
      <AdminRouteSeo />
      <NetworkStatus />

      <Suspense fallback={<RouteLoadingFallback />}>
<Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/catalogo" element={<CatalogPage />} />
      <Route path="/sacola" element={<CartPage />} />
      <Route path="/atendimento" element={<ContactPage />} />

      <Route path="/admin" element={<AdminLogin />} />

      <Route element={<ProtectedAdminRoute />}>
        <Route
          path="/admin/dashboard"
          element={<AdminDashboard />}
        />
        <Route
          path="/admin/produtos"
          element={<AdminProducts />}
        />
        <Route
          path="/admin/importacoes"
          element={<AdminCatalogImports />}
        />
        <Route
          path="/admin/pedidos"
          element={<AdminOrders />}
        />
        <Route
          path="/admin/produtos/novo"
          element={<AdminProductCreate />}
        />
        <Route
          path="/admin/produtos/:productId/editar"
          element={<AdminProductEdit />}
        />
        <Route
          path="/admin/produtos/:productId"
          element={<AdminProductEdit />}
        />
        <Route path="/admin/site" element={<AdminSiteEditor />} />
        <Route path="/admin/site/preview/:page" element={<AdminSitePreview />} />
      </Route>

      <Route path="*" element={<HomePage />} />
    </Routes>
</Suspense>
    </>
  )
}

export default App
