import { supabase } from '../lib/supabase'

export interface AdminDashboardStats {
  totalProducts: number
  publishedProducts: number
  draftProducts: number
  categories: number
  brands: number
  orders: number
}

async function getTableCount(
  table: 'products' | 'categories' | 'brands' | 'orders',
): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select('*', {
      count: 'exact',
      head: true,
    })

  if (error) {
    throw new Error(
      `Não foi possível consultar ${table}: ${error.message}`,
    )
  }

  return count ?? 0
}

async function getPublishedProductsCount(): Promise<number> {
  const { count, error } = await supabase
    .from('products')
    .select('*', {
      count: 'exact',
      head: true,
    })
    .eq('published', true)
    .is('archived_at', null)

  if (error) {
    throw new Error(
      `Não foi possível consultar os produtos publicados: ${error.message}`,
    )
  }

  return count ?? 0
}

export async function getAdminDashboardStats():
Promise<AdminDashboardStats> {
  const [
    totalProducts,
    publishedProducts,
    categories,
    brands,
    orders,
  ] = await Promise.all([
    getTableCount('products'),
    getPublishedProductsCount(),
    getTableCount('categories'),
    getTableCount('brands'),
    getTableCount('orders'),
  ])

  return {
    totalProducts,
    publishedProducts,
    draftProducts: Math.max(
      totalProducts - publishedProducts,
      0,
    ),
    categories,
    brands,
    orders,
  }
}
