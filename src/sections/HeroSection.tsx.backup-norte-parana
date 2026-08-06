const customerSegments = [
  'Tabacarias',
  'Headshops',
  'Lojas de narguilé',
  'Conveniências',
  'Tereré e chimarrão',
  'Produtos lifestyle',
]

const orderSteps = [
  {
    number: '01',
    title: 'Escolha os produtos',
    description:
      'Consulte o catálogo por categoria, marca ou referência e selecione os itens da sua loja.',
  },
  {
    number: '02',
    title: 'Monte sua sacola',
    description:
      'Informe as quantidades desejadas conforme a forma de venda de cada produto.',
  },
  {
    number: '03',
    title: 'Envie a solicitação',
    description:
      'O pedido fica registrado e uma mensagem organizada é aberta no WhatsApp do Klayton.',
  },
]

export function HeroSection() {
  return (
    <section className="hero" id="inicio">
      <div className="container hero__layout">
        <div className="hero__main">
          <p className="eyebrow">
            Representação comercial em Ibiporã e região
          </p>

          <h1 className="hero__title">
            Encontre produtos para sua loja e envie seu pedido pelo WhatsApp.
          </h1>

          <p className="hero__description">
            Um catálogo comercial organizado para consultar produtos, escolher
            quantidades e montar uma solicitação de pedido de forma simples.
          </p>

          <div className="hero__actions">
            <a className="button button--primary button--large" href="/catalogo">
              Acessar catálogo
            </a>

            <a className="hero__contact-link" href="/#contato">
              Falar com Klayton
            </a>
          </div>

          <p className="hero__commercial-note">
            Produtos vendidos por unidade, pacote, pack, caixa, fardo ou outras
            formas comerciais indicadas no catálogo.
          </p>
        </div>

        <div className="hero__segments">
          <p className="hero__segments-label">Atendimento para</p>

          <ul className="hero__segments-list">
            {customerSegments.map((segment) => (
              <li key={segment}>{segment}</li>
            ))}
          </ul>
        </div>

        <div className="hero__steps" aria-label="Como funciona a solicitação">
          {orderSteps.map((step) => (
            <article className="hero__step" key={step.number}>
              <span className="hero__step-number" aria-hidden="true">
                {step.number}
              </span>

              <div>
                <h2 className="hero__step-title">{step.title}</h2>
                <p className="hero__step-description">{step.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
