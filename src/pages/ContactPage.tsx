import { Seo } from '../components/Seo'
import { SiteFooter } from '../components/layout/SiteFooter'
import { SiteHeader } from '../components/layout/SiteHeader'
import { KLAYTON_WHATSAPP_NUMBER } from '../services/orders'
import {
  KLAYTON_COMMERCIAL_EMAIL,
  KLAYTON_COMMERCIAL_EMAIL_URL,
} from '../config/company'

const whatsappMessage = encodeURIComponent(
  'Olá, Klayton! Gostaria de atendimento sobre o catálogo.',
)

export function ContactPage() {
  return (
    <div className="site-shell contact-page">
      <Seo
        title="Atendimento | Klayton Representações"
        description="Fale diretamente com Klayton para tirar dúvidas sobre produtos, disponibilidade e pedidos."
      />

      <SiteHeader />

      <main className="contact-page__main">
        <section className="storefront-container contact-page__card" aria-labelledby="contact-title">
          <p className="storefront-eyebrow">Atendimento comercial</p>
          <h1 id="contact-title">Fale diretamente com Klayton.</h1>
          <p>
            Tire dúvidas sobre produtos, disponibilidade e sua solicitação de pedido pelo WhatsApp.
          </p>
          <a
            className="storefront-button storefront-button--accent"
            href={`https://wa.me/${KLAYTON_WHATSAPP_NUMBER}?text=${whatsappMessage}`}
            target="_blank"
            rel="noreferrer"
          >
            Falar com Klayton <span aria-hidden="true">→</span>
          </a>
          <p className="contact-page__email">
            Para contatos formais, envie um e-mail para{' '}
            <a href={KLAYTON_COMMERCIAL_EMAIL_URL}>
              {KLAYTON_COMMERCIAL_EMAIL}
            </a>
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
