export function HomeHeroV2() {
  return (
    <section
      className="commerce-hero"
      aria-labelledby="commerce-hero-title"
    >
      <div className="ds-container commerce-hero__layout">
        <div className="commerce-hero__content">
          <p className="commerce-hero__eyebrow">
            Representação comercial · Norte do Paraná
          </p>

          <h1 id="commerce-hero-title">
            Produtos para abastecer sua loja.
          </h1>

          <p className="commerce-hero__description">
            Consulte mais de 2 mil itens e envie sua
            solicitação comercial pelo WhatsApp.
          </p>

          <form
            className="commerce-hero__search"
            action="/catalogo"
            method="get"
            role="search"
          >
            <label
              className="commerce-hero__search-label"
              htmlFor="home-product-search"
            >
              Buscar no catálogo
            </label>

            <div className="commerce-hero__search-control">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
              >
                <circle
                  cx="11"
                  cy="11"
                  r="6.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />

                <path
                  d="m16 16 4 4"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.8"
                />
              </svg>

              <input
                id="home-product-search"
                name="busca"
                type="search"
                placeholder="Produto, marca ou referência"
                autoComplete="off"
              />

              <button type="submit">
                Buscar
              </button>
            </div>
          </form>

          <a
            className="commerce-hero__catalog-link"
            href="/catalogo"
          >
            Ver catálogo completo
            <span aria-hidden="true">→</span>
          </a>
        </div>

        <aside
          className="commerce-hero__summary"
          aria-label="Resumo do atendimento"
        >
          <div className="commerce-hero__summary-main">
            <span>Catálogo comercial</span>

            <strong>2 mil+</strong>

            <p>
              Produtos organizados para facilitar consultas
              e reposições.
            </p>
          </div>

          <dl>
            <div>
              <dt>Atendimento</dt>
              <dd>Norte do Paraná</dd>
            </div>

            <div>
              <dt>Público</dt>
              <dd>Lojistas</dd>
            </div>

            <div>
              <dt>Solicitação</dt>
              <dd>Catálogo + WhatsApp</dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  )
}
