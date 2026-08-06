import { supabase } from '../lib/supabase'
import type { SaleUnit } from '../types/catalog'

export type AdminOrderStatus =
  | 'new'
  | 'in_progress'
  | 'completed'
  | 'cancelled'

export interface AdminOrderItem {
  id: string
  productId: string | null
  productName: string
  productSku: string | null
  saleUnit: SaleUnit
  customSaleUnit: string | null
  unitPriceInCents: number | null
  quantity: number
  notes: string | null
}

export interface AdminOrder {
  id: string
  publicCode: string
  customerName: string
  customerPhone: string
  establishmentName: string
  city: string
  notes: string | null
  status: AdminOrderStatus
  whatsappOpenedAt: string | null
  createdAt: string
  updatedAt: string
  items: AdminOrderItem[]
  totalItems: number
}

export interface AdminOrdersResult {
  orders: AdminOrder[]
  total: number
  totalPages: number
}

export interface GetAdminOrdersParams {
  page: number
  search: string
  status: 'all' | AdminOrderStatus
}

interface AdminOrderItemDatabaseRow {
  id: string
  product_id: string | null
  product_name: string
  product_sku: string | null
  sale_unit: SaleUnit
  custom_sale_unit: string | null
  unit_price_in_cents: number | null
  quantity: number
  notes: string | null
}

interface AdminOrderDatabaseRow {
  id: string
  public_code: string
  customer_name: string
  customer_phone: string
  establishment_name: string
  city: string
  notes: string | null
  status: AdminOrderStatus
  whatsapp_opened_at: string | null
  created_at: string
  updated_at: string
  order_items:
    | AdminOrderItemDatabaseRow[]
    | AdminOrderItemDatabaseRow
    | null
}

const ORDERS_PAGE_SIZE = 20

function sanitizeSearch(value: string): string {
  return value
    .replace(/[,%()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
}

function mapOrderItem(
  row: AdminOrderItemDatabaseRow,
): AdminOrderItem {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    productSku: row.product_sku,
    saleUnit: row.sale_unit,
    customSaleUnit: row.custom_sale_unit,
    unitPriceInCents: row.unit_price_in_cents,
    quantity: row.quantity,
    notes: row.notes,
  }
}

function mapOrder(row: AdminOrderDatabaseRow): AdminOrder {
  const rawItems = Array.isArray(row.order_items)
    ? row.order_items
    : row.order_items
      ? [row.order_items]
      : []

  const items = rawItems.map(mapOrderItem)

  return {
    id: row.id,
    publicCode: row.public_code,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    establishmentName: row.establishment_name,
    city: row.city,
    notes: row.notes,
    status: row.status,
    whatsappOpenedAt: row.whatsapp_opened_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items,
    totalItems: items.reduce(
      (total, item) => total + item.quantity,
      0,
    ),
  }
}

export async function getAdminOrders({
  page,
  search,
  status,
}: GetAdminOrdersParams): Promise<AdminOrdersResult> {
  const safePage = Math.max(
    Number.isInteger(page) ? page : 1,
    1,
  )

  const from = (safePage - 1) * ORDERS_PAGE_SIZE
  const to = from + ORDERS_PAGE_SIZE - 1

  let query = supabase
    .from('orders')
    .select(
      `
        id,
        public_code,
        customer_name,
        customer_phone,
        establishment_name,
        city,
        notes,
        status,
        whatsapp_opened_at,
        created_at,
        updated_at,
        order_items (
          id,
          product_id,
          product_name,
          product_sku,
          sale_unit,
          custom_sale_unit,
          unit_price_in_cents,
          quantity,
          notes
        )
      `,
      {
        count: 'exact',
      },
    )

  const normalizedSearch = sanitizeSearch(search)

  if (normalizedSearch) {
    query = query.or(
      [
        `public_code.ilike.%${normalizedSearch}%`,
        `customer_name.ilike.%${normalizedSearch}%`,
        `customer_phone.ilike.%${normalizedSearch}%`,
        `establishment_name.ilike.%${normalizedSearch}%`,
        `city.ilike.%${normalizedSearch}%`,
      ].join(','),
    )
  }

  if (status !== 'all') {
    query = query.eq('status', status)
  }

  const { data, count, error } = await query
    .order('created_at', { ascending: false })
    .range(from, to)

  if (error) {
    throw new Error(
      `Não foi possível carregar os pedidos: ${error.message}`,
    )
  }

  const orders = (
    (data ?? []) as AdminOrderDatabaseRow[]
  ).map(mapOrder)

  const total = count ?? 0

  return {
    orders,
    total,
    totalPages: Math.max(
      Math.ceil(total / ORDERS_PAGE_SIZE),
      1,
    ),
  }
}

export async function updateAdminOrderStatus(
  orderId: string,
  status: AdminOrderStatus,
): Promise<void> {
  const { error } = await supabase
    .from('orders')
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', orderId)

  if (error) {
    throw new Error(
      `Não foi possível alterar o status: ${error.message}`,
    )
  }
}

export function getCustomerWhatsAppUrl(
  phone: string,
): string {
  const digits = phone.replace(/\D/g, '')

  const internationalPhone =
    digits.startsWith('55')
      ? digits
      : `55${digits}`

  return `https://wa.me/${internationalPhone}`
}

export type AdminOrderHistoryEventType =
  | 'order_created'
  | 'status_changed'
  | 'note'

export interface AdminOrderHistoryEvent {
  id: string
  orderId: string
  eventType: AdminOrderHistoryEventType
  previousStatus: AdminOrderStatus | null
  newStatus: AdminOrderStatus | null
  message: string | null
  createdBy: string | null
  createdAt: string
}

interface AdminOrderHistoryDatabaseRow {
  id: string
  order_id: string
  event_type: AdminOrderHistoryEventType
  previous_status: AdminOrderStatus | null
  new_status: AdminOrderStatus | null
  message: string | null
  created_by: string | null
  created_at: string
}

function mapOrderHistoryEvent(
  row: AdminOrderHistoryDatabaseRow,
): AdminOrderHistoryEvent {
  return {
    id: row.id,
    orderId: row.order_id,
    eventType: row.event_type,
    previousStatus: row.previous_status,
    newStatus: row.new_status,
    message: row.message,
    createdBy: row.created_by,
    createdAt: row.created_at,
  }
}

export async function getAdminOrderHistory(
  orderId: string,
): Promise<AdminOrderHistoryEvent[]> {
  const { data, error } = await supabase
    .from('order_history')
    .select(`
      id,
      order_id,
      event_type,
      previous_status,
      new_status,
      message,
      created_by,
      created_at
    `)
    .eq('order_id', orderId)
    .order('created_at', {
      ascending: true,
    })

  if (error) {
    throw new Error(
      `Não foi possível carregar o histórico: ${error.message}`,
    )
  }

  return (
    (data ?? []) as AdminOrderHistoryDatabaseRow[]
  ).map(mapOrderHistoryEvent)
}

export async function addAdminOrderNote(
  orderId: string,
  messageInput: string,
  createdBy: string,
): Promise<void> {
  const message = messageInput.trim()

  if (message.length < 2) {
    throw new Error(
      'Escreva uma observação antes de salvar.',
    )
  }

  if (message.length > 2000) {
    throw new Error(
      'A observação deve ter no máximo 2.000 caracteres.',
    )
  }

  const { error } = await supabase
    .from('order_history')
    .insert({
      order_id: orderId,
      event_type: 'note',
      previous_status: null,
      new_status: null,
      message,
      created_by: createdBy,
    })

  if (error) {
    throw new Error(
      `Não foi possível salvar a observação: ${error.message}`,
    )
  }
}
