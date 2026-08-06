import { lazy, Suspense } from 'react'

import { Route, Routes } from 'react-router'
import { ProtectedAdminRoute } from './components/admin/ProtectedAdminRoute'
import { AdminRouteSeo } from './components/admin/AdminRouteSeo'

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })))
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin').then(m => ({ default: m.AdminLogin })))
const AdminProducts = lazy(() => import('./pages/admin/AdminProducts').then(m => ({ default: m.AdminProducts })))
const AdminOrders = lazy(() => import('./pages/admin/AdminOrders').then(m => ({ default: m.AdminOrders })))
const AdminCatalogImports = lazy(() => import('./pages/admin/AdminCatalogImports').then(m => ({ default: m.AdminCatalogImports })))
const AdminProductEdit = lazy(() => import('./pages/admin/AdminProductEdit').then(m => ({ default: m.AdminProductEdit })))
const AdminProductCreate = lazy(() => import('./pages/admin/AdminProductCreate').then(m => ({ default: m.AdminProductCreate })))
const HomePage = lazy(() => import('./pages/HomePage').then(m => ({ default: m.HomePage })))
const CatalogPage = lazy(() => import('./pages/CatalogPage').then(m => ({ default: m.CatalogPage })))
const CartPage = lazy(() => import('./pages/CartPage').then(m => ({ default: m.CartPage })))

function App() {
  return (
    <>
      <AdminRouteSeo />

      <Suspense fallback={<div style={{padding:'40px'}}>Carregando...</div>}>
<Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/catalogo" element={<CatalogPage />} />
      <Route path="/sacola" element={<CartPage />} />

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
      </Route>

      <Route path="*" element={<HomePage />} />
    </Routes>
</Suspense>
    </>
  )
}

export default App
