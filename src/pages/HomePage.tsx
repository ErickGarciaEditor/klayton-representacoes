import { Seo } from '../components/Seo'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { HomeReference } from '../sections/HomeReference'

export function HomePage() {
  return (
    <div className="site-shell ref-site">
      <Seo
        title="Klayton Representações | Catálogo comercial"
        description="Catálogo comercial para lojistas atendidos pela Klayton Representações no Norte do Paraná."
      />

      <SiteHeader />

      <main>
        <HomeReference />
      </main>

      <SiteFooter />
    </div>
  )
}
