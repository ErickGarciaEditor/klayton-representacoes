import { Seo } from '../Seo'

interface AdminSeoProps {
  title: string
}

export function AdminSeo({ title }: AdminSeoProps) {
  return (
    <Seo
      title={`${title} | Klayton Representações`}
      description="Área administrativa restrita da Klayton Representações."
      noIndex
    />
  )
}
