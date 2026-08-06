const whatsappNumber = '554396866714'

const whatsappMessage = encodeURIComponent(
  'Olá, Klayton! Gostaria de conhecer os produtos disponíveis.',
)

export function HomeHero() {
  return (
    <section className="home-hero" id="inicio">
      <div className="container">
        <div className="home-hero__content">
          <p className="eyebrow">
            Representação comercial em Ibiporã e região
          </p>

          <h1 className="home-hero__title">
            Encontre os produtos certos para abastecer sua loja.
          </h1>

          <p className="home-hero__description">
            Catálogo organizado para tabacarias, headshops, lojas de narguilé,
            conveniências e estabelecimentos de tereré, chimarrão e lifestyle.
          </p>

          <div className="home-hero__actions">
            <a
              className="button button--primary button--large"
              href="/catalogo"
            >
              Ver produtos
            </a>

            <a
              className="button button--secondary button--large"
              href={`https://wa.me/${whatsappNumber}?text=${whatsappMessage}`}
              target="_blank"
              rel="noreferrer"
            >
              Falar pelo WhatsApp
            </a>
          </div>
        </div>

        <div className="home-hero__process" aria-label="Como funciona">
          <article className="home-hero__process-item">
            <span aria-hidden="true">01</span>

            <div>
              <strong>Explore o catálogo</strong>
              <p>Encontre produtos por categoria, marca ou referência.</p>
            </div>
          </article>

          <article className="home-hero__process-item">
            <span aria-hidden="true">02</span>

            <div>
              <strong>Monte sua solicitação</strong>
              <p>Escolha os produtos, quantidades e formas de venda.</p>
            </div>
          </article>

          <article className="home-hero__process-item">
            <span aria-hidden="true">03</span>

            <div>
              <strong>Envie para o Klayton</strong>
              <p>A solicitação será registrada e aberta no WhatsApp.</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
