import { Seo } from '../components/Seo'
import { SiteHeader } from '../components/layout/SiteHeader'
import { CatalogSection } from '../sections/CatalogSection'

export function CatalogPage() {
  return (
    <div className="site-shell catalog-page-v2 k3-app">
      <Seo
        title="Catálogo de produtos | Klayton Representações"
        description="Pesquise produtos por nome, referência, marca, categoria e forma de venda no catálogo da Klayton Representações."
      />

      <SiteHeader />

      <main>
        <header className="k3-catalog-intro">
          <div className="k3-container">
            <p className="k3-eyebrow">
              Catálogo comercial
            </p>

            <h1>Produtos para sua loja.</h1>

            <p>
              Busque, filtre e adicione os itens à sua sacola.
            </p>
          </div>
        </header>

        <CatalogSection />
      </main>
    </div>
  )
}
