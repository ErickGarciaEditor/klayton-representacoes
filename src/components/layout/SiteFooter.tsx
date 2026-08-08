import { Link } from 'react-router'

export function SiteFooter() {
  return (
    <footer className="ref-footer">
      <div className="storefront-container ref-footer__main">
        <div className="ref-footer__brand">
          <div className="ref-logo ref-logo--footer"><strong>Klayton</strong><small>Representações</small></div>
          <p>Catálogo B2B para lojistas.</p>
        </div>
        <nav className="ref-footer__nav" aria-label="Navegação do rodapé"><Link to="/catalogo">Catálogo</Link><Link to="/sacola">Sacola</Link><Link to="/atendimento">Atendimento</Link></nav>
      </div>
      <div className="storefront-container ref-footer__bottom">© {new Date().getFullYear()} Klayton Representações. Todos os direitos reservados.</div>
    </footer>
  )
}
