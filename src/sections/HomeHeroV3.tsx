import { Link } from 'react-router'

export function HomeHeroV3() {
  return (
    <section
      className="k3-home-hero"
      aria-labelledby="k3-home-hero-title"
    >
      <div className="k3-container k3-home-hero__layout">
        <div className="k3-home-hero__content">
          <p className="k3-eyebrow">
            Representação comercial no Norte do Paraná
          </p>

          <h1
            className="k3-home-hero__title"
            id="k3-home-hero-title"
          >
            Encontre produtos para abastecer sua loja.
          </h1>

          <p className="k3-home-hero__description">
            Consulte o catálogo, selecione os itens e envie sua
            solicitação comercial diretamente pelo WhatsApp.
          </p>

          <form
            className="k3-home-hero__search"
            action="/catalogo"
            method="get"
            role="search"
          >
            <label
              className="k3-visually-hidden"
              htmlFor="k3-home-search"
            >
              Pesquisar no catálogo
            </label>

            <div className="k3-home-hero__search-field">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
              >
                <circle
                  cx="10.8"
                  cy="10.8"
                  r="6.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />

                <path
                  d="m15.4 15.4 4.1 4.1"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.8"
                />
              </svg>

              <input
                id="k3-home-search"
                name="busca"
                type="search"
                placeholder="Produto, marca ou referência"
                autoComplete="off"
              />
            </div>

            <button
              className="k3-button k3-button--accent"
              type="submit"
            >
              Buscar
            </button>
          </form>

          <div className="k3-home-hero__actions">
            <Link
              className="k3-button k3-button--primary"
              to="/catalogo"
            >
              Explorar catálogo
              <span aria-hidden="true">→</span>
            </Link>

            <a
              className="k3-button k3-button--secondary"
              href="/#contato"
            >
              Falar com Klayton
            </a>
          </div>
        </div>

        <aside
          className="k3-home-hero__panel"
          aria-label="Informações sobre o atendimento"
        >
          <div className="k3-home-hero__panel-heading">
            <span>Catálogo para lojistas</span>

            <strong>
              Consulta simples e atendimento direto.
            </strong>
          </div>

          <dl className="k3-home-hero__facts">
            <div>
              <dt>Região atendida</dt>
              <dd>Norte do Paraná</dd>
            </div>

            <div>
              <dt>Solicitação</dt>
              <dd>Catálogo e WhatsApp</dd>
            </div>

            <div>
              <dt>Atendimento</dt>
              <dd>Exclusivo para lojistas</dd>
            </div>
          </dl>
        </aside>
      </div>

      <div className="k3-home-hero__benefits">
        <div className="k3-container">
          <div>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M5 12.5 9.2 17 19 7"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
              />
            </svg>

            <span>Produtos organizados por categoria</span>
          </div>

          <div>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M4 6h16v12H4V6Zm0 4h16"
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.8"
              />
            </svg>

            <span>Solicitação sem pagamento online</span>
          </div>

          <div>
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path
                d="M6 5h12v10H9l-3 3V5Z"
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                strokeWidth="1.8"
              />
            </svg>

            <span>Confirmação comercial pelo WhatsApp</span>
          </div>
        </div>
      </div>
    </section>
  )
}
