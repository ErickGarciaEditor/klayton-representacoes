const whatsappNumber = '554396866714'

const whatsappMessage = encodeURIComponent(
  'Olá, Klayton! Gostaria de conhecer os produtos disponíveis.',
)

const whatsappUrl =
  `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`

export function HomeContactSection() {
  return (
    <section
      className="home-contact-v2"
      id="contato"
      aria-labelledby="home-contact-title"
    >
      <div className="ds-container home-contact-v2__layout">
        <div className="home-contact-v2__content">
          <p className="ds-kicker">
            Atendimento comercial
          </p>

          <h2 id="home-contact-title">
            Vamos abastecer sua loja?
          </h2>

          <p>
            Consulte os produtos disponíveis e fale
            diretamente com Klayton para confirmar preços,
            disponibilidade e condições comerciais.
          </p>

          <a
            className="ds-button ds-button--primary ds-button--large"
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
          >
            Conversar pelo WhatsApp
            <span aria-hidden="true">↗</span>
          </a>
        </div>

        <dl className="home-contact-v2__details">
          <div>
            <dt>Área atendida</dt>
            <dd>Norte do Paraná</dd>
          </div>

          <div>
            <dt>Atendimento</dt>
            <dd>Exclusivo para lojistas</dd>
          </div>

          <div>
            <dt>Solicitação</dt>
            <dd>Catálogo e WhatsApp</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
