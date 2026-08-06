import { Seo } from '../components/Seo'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { BrandsSection } from '../sections/BrandsSection'
import { HomeCategoriesSection } from '../sections/HomeCategoriesSection'
import { HomeContactSection } from '../sections/HomeContactSection'
import { HomeHeroV2 } from '../sections/HomeHeroV2'
import { HomeProcessSection } from '../sections/HomeProcessSection'

export function HomePage() {
  return (
    <div className="site-shell home-page-v2">
      <Seo
        title="Klayton Representações | Catálogo comercial"
        description="Catálogo comercial para tabacarias, conveniências, headshops e lojas especializadas atendidas no Norte do Paraná."
      />

      <SiteHeader />

      <main>
        <HomeHeroV2 />
        <BrandsSection />
        <HomeCategoriesSection />
        <HomeProcessSection />

        <section
          className="home-service-v2"
          id="sobre"
          aria-labelledby="home-service-title"
        >
          <div className="ds-container home-service-v2__layout">
            <p className="ds-kicker">
              Norte do Paraná
            </p>

            <div>
              <h2 id="home-service-title">
                Atendimento comercial pensado para lojistas.
              </h2>

              <p>
                Um catálogo organizado para facilitar
                consultas, reposições e novas solicitações
                de produtos.
              </p>
            </div>

            <a href="/catalogo">
              Consultar produtos
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>

        <HomeContactSection />
      </main>

      <SiteFooter />
    </div>
  )
}
