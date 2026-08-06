import { useCart } from '../../context/useCart'
import { useState } from 'react'

const navigationItems = [
  { label: 'Início', href: '/' },
  { label: 'Catálogo', href: '/catalogo' },
  { label: 'Marcas', href: '/#marcas' },
  { label: 'Sobre', href: '/#sobre' },
  { label: 'Contato', href: '/#contato' },
]

export function SiteHeader() {
  const { totalItems } = useCart()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  function closeMenu() {
    setIsMenuOpen(false)
  }

  return (
    <header className="site-header">
      <div className="container site-header__content">
        <a
          className="brand"
          href="/"
          aria-label="Klayton Representações — página inicial"
          onClick={closeMenu}
        >
<span className="brand__text">
            <strong className="brand__name">Klayton</strong>
            <span className="brand__descriptor">Representações</span>
          </span>
        </a>

        <nav
          id="main-navigation"
          className={`site-navigation${isMenuOpen ? ' site-navigation--open' : ''}`}
          aria-label="Navegação principal"
        >
          <ul className="site-navigation__list">
            {navigationItems.map((item) => (
              <li key={item.href}>
                <a
                  className="site-navigation__link"
                  href={item.href}
                  onClick={closeMenu}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="site-header__actions">
          <a
            className="cart-link"
            href="/sacola"
            aria-label={`Sacola com ${totalItems} ${
              totalItems === 1 ? 'item' : 'itens'
            }`}
            onClick={closeMenu}
          >
            <span>Sacola</span>

            <span className="cart-link__count" aria-hidden="true">
              {totalItems}
            </span>
          </a>

          <a
            className="button button--primary site-header__catalog-button"
            href="/catalogo"
            onClick={closeMenu}
          >
            Ver catálogo
          </a>

          <button
            className="menu-toggle"
            type="button"
            aria-controls="main-navigation"
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setIsMenuOpen((currentState) => !currentState)}
          >
            <span className="menu-toggle__label">
              {isMenuOpen ? 'Fechar' : 'Menu'}
            </span>

            <span
              className={`menu-toggle__icon${isMenuOpen ? ' menu-toggle__icon--open' : ''}`}
              aria-hidden="true"
            >
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
