import { Link } from 'react-router'

export function SiteFooter() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="ref-footer">
      <div className="ref-container ref-footer__main">
        <div className="ref-footer__brand">
          <div className="ref-footer__mark">
            K
          </div>

          <div>
            <strong>Klayton</strong>
            <span>Representações</span>
          </div>

          <p>
            Catálogo comercial para lojistas atendidos
            no Norte do Paraná.
          </p>
        </div>

        <div className="ref-footer__nav">
          <div>
            <strong>Navegação</strong>

            <Link to="/catalogo">
              Catálogo
            </Link>

            <a href="/#categorias">
              Categorias
            </a>

            <a href="/#marcas">
              Marcas
            </a>
          </div>

          <div>
            <strong>Atendimento</strong>

            <a href="/#como-comprar">
              Como comprar
            </a>

            <a href="/#contato">
              Contato
            </a>
          </div>
        </div>
      </div>

      <div className="ref-container ref-footer__bottom">
        <span>
          © {currentYear} Klayton Representações
        </span>

        <span>
          Norte do Paraná
        </span>
      </div>
    </footer>
  )
}
