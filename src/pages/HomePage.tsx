import { Seo } from '../components/Seo'
import { SiteHeader } from '../components/layout/SiteHeader'
import { HeroSection } from '../sections/HeroSection'
import { BrandsSection } from '../sections/BrandsSection'

export function HomePage() {
  return (
    <div className="site-shell">
      <Seo
        title="Klayton Representações | Catálogo comercial"
        description="Consulte produtos para tabacarias, conveniências e estabelecimentos atendidos pela Klayton Representações."
      />
      <SiteHeader />

      <main>
        <HeroSection />

        <section className="home-catalog-callout">
          <div className="container home-catalog-callout__layout">
            <div>
              <p className="eyebrow">Catálogo comercial</p>

              <h2>
                Produtos organizados para facilitar a reposição da sua loja.
              </h2>

              <p>
                Consulte o catálogo completo, pesquise por nome ou referência
                e adicione os itens desejados à sacola.
              </p>
            </div>

            <a className="button button--primary" href="/catalogo">
              Ver catálogo completo
            </a>
          </div>
        </section>

        <BrandsSection />

        <section className="placeholder-section" id="sobre">
          <div className="container">
            <p className="eyebrow">Atendimento comercial</p>

            <h2>
              Atendimento para lojistas em todo o Norte do Paraná, com catálogo atualizado e solicitação de pedidos diretamente pelo WhatsApp.
            </h2>
          </div>
        </section>

        <section className="placeholder-section" id="contato">
          <div className="container">
            <p className="eyebrow">Atendimento comercial</p>
            <h2>Fale diretamente com Klayton.</h2>
          </div>
        </section>
      </main>
    </div>
  )
}
