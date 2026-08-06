export function SiteFooter() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="site-footer-v2">
      <div className="ds-container site-footer-v2__main">
        <div className="site-footer-v2__brand">
          <strong>Klayton</strong>
          <span>Representações</span>

          <p>
            Catálogo comercial e atendimento para lojistas
            do Norte do Paraná.
          </p>
        </div>

        <nav aria-label="Navegação do rodapé">
          <a href="/catalogo">
            Catálogo
          </a>

          <a href="/#marcas">
            Marcas
          </a>

          <a href="/#sobre">
            Atendimento
          </a>

          <a href="/#contato">
            Contato
          </a>
        </nav>
      </div>

      <div className="ds-container site-footer-v2__bottom">
        <span>
          © {currentYear} Klayton Representações
        </span>

        <span>
          Atendimento comercial no Norte do Paraná
        </span>
      </div>
    </footer>
  )
}
