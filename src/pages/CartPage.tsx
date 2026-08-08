import { Seo } from '../components/Seo'
import { SiteHeader } from '../components/layout/SiteHeader'
import { SiteFooter } from '../components/layout/SiteFooter'
import { CartSection } from '../sections/CartSection'

export function CartPage() {
  return (
    <div className="site-shell cart-page-commerce">
      <Seo
        title="Sacola de produtos | Klayton Representações"
        description="Revise os produtos selecionados e envie sua solicitação comercial para a Klayton Representações."
        noIndex
      />
      <SiteHeader />

      <main className="public-page">
        <CartSection />
      </main>

      <SiteFooter />
    </div>
  )
}
