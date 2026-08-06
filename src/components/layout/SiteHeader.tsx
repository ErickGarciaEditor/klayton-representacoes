import { useState } from 'react'
import { Link } from 'react-router'
import { useCart } from '../../context/useCart'

const navigationItems = [
  {
    label: 'Catálogo',
    href: '/catalogo',
  },
  {
    label: 'Marcas',
    href: '/#marcas',
  },
  {
    label: 'Atendimento',
    href: '/#sobre',
  },
  {
    label: 'Contato',
    href: '/#contato',
  },
]

export function SiteHeader() {
  const { totalItems } = useCart()
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  function closeMenu() {
    setIsMenuOpen(false)
  }

  return (
    <header className="public-header">
      <div className="ds-container public-header__inner">
        <Link
          className="public-header__brand"
          to="/"
          aria-label="Klayton Representações — página inicial"
          onClick={closeMenu}
        >
          <strong>Klayton</strong>
          <span>Representações</span>
        </Link>

        <nav
          id="public-navigation"
          className={`public-navigation${
            isMenuOpen
              ? ' public-navigation--open'
              : ''
          }`}
          aria-label="Navegação principal"
        >
          <ul>
            {navigationItems.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={closeMenu}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="public-header__actions">
          <Link
            className="public-header__cart"
            to="/sacola"
            aria-label={`Sacola com ${totalItems} ${
              totalItems === 1 ? 'item' : 'itens'
            }`}
            onClick={closeMenu}
          >
            <span>Sacola</span>

            <span
              className="public-header__cart-count"
              aria-hidden="true"
            >
              {totalItems}
            </span>
          </Link>

          <Link
            className="ds-button ds-button--primary public-header__catalog"
            to="/catalogo"
            onClick={closeMenu}
          >
            Ver catálogo
          </Link>

          <button
            className="public-header__menu-button"
            type="button"
            aria-controls="public-navigation"
            aria-expanded={isMenuOpen}
            aria-label={
              isMenuOpen
                ? 'Fechar menu'
                : 'Abrir menu'
            }
            onClick={() =>
              setIsMenuOpen((currentState) => !currentState)
            }
          >
            <span>
              {isMenuOpen ? 'Fechar' : 'Menu'}
            </span>

            <span
              className={`public-header__menu-icon${
                isMenuOpen
                  ? ' public-header__menu-icon--open'
                  : ''
              }`}
              aria-hidden="true"
            >
              <i />
              <i />
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
