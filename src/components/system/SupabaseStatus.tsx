import { useEffect, useState } from 'react'
import {
  getPublicCategories,
  type PublicCategory,
} from '../../services/catalog'

type LoadingState = 'loading' | 'success' | 'error'

export function SupabaseStatus() {
  const [status, setStatus] = useState<LoadingState>('loading')
  const [categories, setCategories] = useState<PublicCategory[]>([])
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isCurrent = true

    async function loadCategories() {
      try {
        const result = await getPublicCategories()

        if (!isCurrent) {
          return
        }

        setCategories(result)
        setStatus('success')
      } catch (error) {
        if (!isCurrent) {
          return
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Erro desconhecido ao conectar com o banco.',
        )
        setStatus('error')
      }
    }

    void loadCategories()

    return () => {
      isCurrent = false
    }
  }, [])

  if (status === 'loading') {
    return (
      <p className="database-status" role="status">
        Verificando conexão com o catálogo…
      </p>
    )
  }

  if (status === 'error') {
    return (
      <p className="database-status database-status--error" role="alert">
        {errorMessage}
      </p>
    )
  }

  return (
    <p className="database-status database-status--success" role="status">
      Banco conectado: {categories.length} categorias disponíveis.
    </p>
  )
}
