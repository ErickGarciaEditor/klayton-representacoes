const businessSegments = [
  'Tabacarias',
  'Conveniências',
  'Headshops',
  'Lojas de narguilé',
  'Tereré e chimarrão',
  'Lifestyle',
]

export function HomeHeroV2() {
  return (
    <section
      className="compact-hero"
      aria-labelledby="compact-hero-title"
    >
      <div className="ds-container compact-hero__inner">
        <div className="compact-hero__content">
          <p className="ds-kicker">
            Representação comercial no Norte do Paraná
          </p>

          <h1
            className="compact-hero__title"
            id="compact-hero-title"
          >
            Mais de 2 mil produtos para sua loja.
          </h1>

          <p className="compact-hero__description">
            Consulte o catálogo, monte sua sacola e envie
            sua solicitação diretamente pelo WhatsApp.
          </p>

          <div className="compact-hero__actions">
            <a
              className="ds-button ds-button--primary ds-button--large"
              href="/catalogo"
            >
              Explorar catálogo
              <span aria-hidden="true">↗</span>
            </a>

            <a
              className="compact-hero__contact"
              href="/#contato"
            >
              Falar com Klayton
            </a>
          </div>
        </div>

        <div
          className="compact-hero__process"
          aria-label="Como funciona a solicitação"
        >
          <article>
            <span aria-hidden="true">01</span>
            <strong>Encontre</strong>
            <p>Pesquise por produto, marca ou referência.</p>
          </article>

          <article>
            <span aria-hidden="true">02</span>
            <strong>Selecione</strong>
            <p>Escolha os itens e informe as quantidades.</p>
          </article>

          <article>
            <span aria-hidden="true">03</span>
            <strong>Envie</strong>
            <p>Finalize a solicitação pelo WhatsApp.</p>
          </article>
        </div>
      </div>

      <div className="ds-container compact-hero__audience">
        <span>Atendimento para</span>

        <ul>
          {businessSegments.map((segment) => (
            <li key={segment}>{segment}</li>
          ))}
        </ul>
      </div>
    </section>
  )
}
