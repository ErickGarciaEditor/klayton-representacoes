import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

export function NetworkStatus() {
  const { pathname } = useLocation()
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)

  useEffect(() => {
    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (isOnline) return null

  const isAdmin = pathname.startsWith('/admin')
  return (
    <div className={`network-status${isAdmin ? ' network-status--admin' : ''}`} role="status">
      <strong>{isAdmin ? 'Conexão necessária' : 'Você está offline'}</strong>
      <span>
        {isAdmin
          ? 'O Admin não funciona offline. Reconecte-se antes de continuar.'
          : 'O aplicativo está disponível, mas catálogo e dados remotos precisam de conexão.'}
      </span>
    </div>
  )
}
