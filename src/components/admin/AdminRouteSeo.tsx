import { useLocation } from 'react-router'
import { Seo } from '../Seo'

export function AdminRouteSeo() {
  const location = useLocation()

  if (!location.pathname.startsWith('/admin')) {
    return null
  }

  return (
    <Seo
      title="Área administrativa | Klayton Representações"
      description="Área administrativa restrita da Klayton Representações."
      noIndex
    />
  )
}
