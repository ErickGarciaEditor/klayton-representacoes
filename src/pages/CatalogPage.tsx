import { Seo } from '../components/Seo'
import { SiteHeader } from '../components/layout/SiteHeader'
import { CatalogSection } from '../sections/CatalogSection'

export function CatalogPage() {
  return (
    <div className="site-shell catalog-page-v2">
      <Seo
        title="Catálogo de produtos | Klayton Representações"
        description="Pesquise produtos por nome, referência, marca, categoria e forma de venda no catálogo da Klayton Representações."
      />

      <SiteHeader />

      <main>
        <header className="catalog-page-v2__intro">
          <div className="ds-container">
            <p className="ds-kicker">Catálogo comercial</p>

            <h1>Encontre o que sua loja precisa.</h1>

            <p>
              Pesquise entre os produtos disponíveis e envie
              sua solicitação pelo WhatsApp.
            </p>
          </div>
        </header>

        <CatalogSection />
      </main>
    </div>
  )
}
