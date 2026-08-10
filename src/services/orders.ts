import type { CartItem } from '../context/CartContext'
import {
  formatProductPrice,
  getSaleUnitLabel,
} from '../lib/catalog'
import { supabase } from '../lib/supabase'
import {
  getEssencePackMissingQuantity,
  getEssenceTotalQuantity,
  getProductMinimumQuantity,
  isEssenceProduct,
  isValidProductQuantity,
} from '../lib/productQuantity'

export const KLAYTON_WHATSAPP_NUMBER = '554396866714'

export interface PublicOrderCustomer {
  name: string
  phone: string
  establishmentName: string
  city: string
  notes: string
}

export interface SubmittedPublicOrder {
  orderId: string
  publicCode: string
  whatsappUrl: string
}

interface PublicOrderRpcResponse {
  order_id: string
  public_code: string
}

function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

function normalizePhone(value: string): string {
  return value.replace(/\D/g, '')
}

function validateCustomer(
  customer: PublicOrderCustomer,
): PublicOrderCustomer {
  const normalizedCustomer = {
    name: normalizeText(customer.name),
    phone: normalizePhone(customer.phone),
    establishmentName: normalizeText(
      customer.establishmentName,
    ),
    city: normalizeText(customer.city),
    notes: customer.notes.trim(),
  }

  if (normalizedCustomer.name.length < 2) {
    throw new Error('Informe o nome da pessoa responsável.')
  }

  if (
    normalizedCustomer.phone.length < 10 ||
    normalizedCustomer.phone.length > 13
  ) {
    throw new Error('Informe um telefone válido com DDD.')
  }

  if (normalizedCustomer.establishmentName.length < 2) {
    throw new Error('Informe o nome do estabelecimento.')
  }

  if (normalizedCustomer.city.length < 2) {
    throw new Error('Informe a cidade do estabelecimento.')
  }

  if (normalizedCustomer.notes.length > 1000) {
    throw new Error(
      'As observações devem ter no máximo 1.000 caracteres.',
    )
  }

  return normalizedCustomer
}

function validateItems(items: CartItem[]): void {
  if (items.length === 0) {
    throw new Error(
      'Adicione pelo menos um produto à sacola.',
    )
  }

  if (items.length > 60) {
    throw new Error(
      'A solicitação pode ter no máximo 60 produtos diferentes.',
    )
  }

  for (const item of items) {
    const minimumQuantity = getProductMinimumQuantity(item.product)

    if (
      isEssenceProduct(item.product) &&
      !isValidProductQuantity(item.product, item.quantity)
    ) {
      throw new Error(
        'Essências são vendidas em múltiplos de 5 unidades.',
      )
    }

    if (
      !Number.isInteger(item.quantity) ||
      item.quantity < minimumQuantity ||
      item.quantity > 999
    ) {
      throw new Error(
        `A quantidade de ${item.product.name} deve estar entre ` +
          `${minimumQuantity} e 999.`,
      )
    }
  }

  const essenceTotal = getEssenceTotalQuantity(items)
  const missingQuantity = getEssencePackMissingQuantity(essenceTotal)

  if (missingQuantity > 0) {
    throw new Error(
      `Adicione mais ${missingQuantity} essências para completar ` +
        'o próximo pack de 10 unidades.',
    )
  }
}

function buildWhatsAppMessage(
  customer: PublicOrderCustomer,
  items: CartItem[],
  publicCode: string,
): string {
  const totalQuantity = items.reduce(
    (total, item) => total + item.quantity,
    0,
  )

  const productLines = items.flatMap(
    ({ product, quantity }, index) => {
      const lines = [
        `*${index + 1}. ${product.name}*`,
      ]

      if (product.sku) {
        lines.push(`Referência: ${product.sku}`)
      }

      lines.push(
        `Venda: ${getSaleUnitLabel(product)}`,
        `Quantidade: ${quantity}`,
        `Preço: ${formatProductPrice(product)}`,
      )

      return [...lines, '']
    },
  )

  const messageLines = [
    '*NOVA SOLICITAÇÃO PELO SITE*',
    `Código: ${publicCode}`,
    '',
    '*DADOS DO CLIENTE*',
    `Responsável: ${customer.name}`,
    `Telefone: ${customer.phone}`,
    `Estabelecimento: ${customer.establishmentName}`,
    `Cidade: ${customer.city}`,
    '',
    '*PRODUTOS*',
    ...productLines,
    `Produtos diferentes: ${items.length}`,
    `Quantidade total: ${totalQuantity}`,
  ]

  if (customer.notes) {
    messageLines.push(
      '',
      '*OBSERVAÇÕES*',
      customer.notes,
    )
  }

  messageLines.push(
    '',
    'Solicitação sujeita à confirmação de preço e disponibilidade.',
  )

  return messageLines.join('\n')
}

function buildWhatsAppUrl(message: string): string {
  return (
    `https://wa.me/${KLAYTON_WHATSAPP_NUMBER}` +
    `?text=${encodeURIComponent(message)}`
  )
}

export async function submitPublicOrder(
  customerInput: PublicOrderCustomer,
  items: CartItem[],
): Promise<SubmittedPublicOrder> {
  const customer = validateCustomer(customerInput)

  validateItems(items)

  const { data, error } = await supabase.rpc(
    'submit_public_order',
    {
      p_customer_name: customer.name,
      p_customer_phone: customer.phone,
      p_establishment_name:
        customer.establishmentName,
      p_city: customer.city,
      p_notes: customer.notes || null,
      p_items: items.map(({ product, quantity }) => ({
        product_id: product.id,
        quantity,
      })),
    },
  )

  if (error) {
    throw new Error(
      error.message ||
        'Não foi possível registrar a solicitação.',
    )
  }

  if (
    !data ||
    typeof data !== 'object' ||
    typeof data.order_id !== 'string' ||
    typeof data.public_code !== 'string'
  ) {
    throw new Error(
      'O pedido foi processado, mas a resposta do servidor é inválida.',
    )
  }

  const response = data as PublicOrderRpcResponse

  const message = buildWhatsAppMessage(
    customer,
    items,
    response.public_code,
  )

  return {
    orderId: response.order_id,
    publicCode: response.public_code,
    whatsappUrl: buildWhatsAppUrl(message),
  }
}
