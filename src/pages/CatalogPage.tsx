import { Seo } from '../components/Seo'
import { SiteHeader } from '../components/layout/SiteHeader'
import { CatalogSection } from '../sections/CatalogSection'

export function CatalogPage() {
  return (
    <div className="site-shell">
      <Seo
        title="Catálogo de produtos | Klayton Representações"
        description="Pesquise produtos por nome, referência, marca, categoria e forma de venda no catálogo da Klayton Representações."
      />
      <SiteHeader />

      <main className="public-page">
        <header className="public-page__intro">
          <div className="container">
            <p className="eyebrow">Catálogo completo</p>

            <h1>Encontre os produtos para o seu estabelecimento.</h1>

            <p>
              Pesquise por nome ou referência, filtre os resultados e adicione
              os produtos desejados à sacola.
            </p>
          </div>
        </header>

        <CatalogSection />
      </main>
    </div>
  )
}
