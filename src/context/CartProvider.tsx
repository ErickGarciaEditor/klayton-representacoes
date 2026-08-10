import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Product } from '../types/catalog'
import {
  getProductMinimumQuantity,
  getProductQuantityStep,
  isValidProductQuantity,
  normalizeProductQuantity,
} from '../lib/productQuantity'
import {
  CartContext,
  type CartItem,
  type CartContextValue,
} from './CartContext'

interface CartProviderProps {
  children: ReactNode
}

const STORAGE_KEY = 'klayton-representacoes-cart'

function loadStoredItems(): CartItem[] {
  try {
    const storedValue = localStorage.getItem(STORAGE_KEY)

    if (!storedValue) {
      return []
    }

    const parsedValue: unknown = JSON.parse(storedValue)

    if (!Array.isArray(parsedValue)) {
      return []
    }

    return parsedValue.filter((item): item is CartItem => {
      if (!item || typeof item !== 'object') {
        return false
      }

      const candidate = item as Partial<CartItem>

      return (
        candidate.product !== undefined &&
        typeof candidate.product.id === 'string' &&
        typeof candidate.quantity === 'number' &&
        candidate.quantity > 0
      )
    }).map((item) => ({
      ...item,
      quantity: normalizeProductQuantity(item.product, item.quantity),
    }))
  } catch {
    return []
  }
}

export function CartProvider({ children }: CartProviderProps) {
  const [items, setItems] = useState<CartItem[]>(loadStoredItems)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }, [items])

  const totalItems = useMemo(
    () => items.reduce((total, item) => total + item.quantity, 0),
    [items],
  )

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalItems,
      addItem(product: Product) {
        setItems((currentItems) => {
          const existingItem = currentItems.find(
            (item) => item.product.id === product.id,
          )

          if (existingItem) {
            const step = getProductQuantityStep(product)
            return currentItems.map((item) =>
              item.product.id === product.id
                ? {
                    ...item,
                    quantity: Math.min(
                      item.quantity + step,
                      999 - (999 % step),
                    ),
                  }
                : item,
            )
          }

          return [
            ...currentItems,
            {
              product,
              quantity: getProductMinimumQuantity(product),
            },
          ]
        })
      },
      removeItem(productId: string) {
        setItems((currentItems) =>
          currentItems.filter((item) => item.product.id !== productId),
        )
      },
      updateQuantity(productId: string, quantity: number) {
        setItems((currentItems) => {
          if (quantity <= 0) {
            return currentItems.filter(
              (item) => item.product.id !== productId,
            )
          }

          return currentItems.map((item) => {
            if (item.product.id !== productId) return item
            return isValidProductQuantity(item.product, quantity)
              ? { ...item, quantity }
              : item
          })
        })
      },
      clearCart() {
        setItems([])
      },
    }),
    [items, totalItems],
  )

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  )
}
