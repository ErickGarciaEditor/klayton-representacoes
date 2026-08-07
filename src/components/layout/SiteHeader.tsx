import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useCart } from '../../context/useCart'

const navigationItems = [
  {
    label: 'Catálogo',
    href: '/catalogo',
  },
  {
    label: 'Categorias',
    href: '/#categorias',
  },
  {
    label: 'Marcas',
    href: '/#marcas',
  },
  {
    label: 'Como comprar',
    href: '/#como-comprar',
  },
  {
    label: 'Atendimento',
    href: '/#contato',
  },
]

export function SiteHeader() {
  const { totalItems } = useCart()

  const [isMenuOpen, setIsMenuOpen] =
    useState(false)

  const [isSearchOpen, setIsSearchOpen] =
    useState(false)

  function closeNavigation() {
    setIsMenuOpen(false)
  }

  useEffect(() => {
    if (!isMenuOpen) {
      return
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => {
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isMenuOpen])

  return (
    <header className="k4-site-header">
      <div className="k4-container k4-site-header__bar">
        <Link
          className="k4-site-header__brand"
          to="/"
          aria-label="Klayton Representações — início"
          onClick={closeNavigation}
        >
          <span
            className="k4-site-header__brand-mark"
            aria-hidden="true"
          >
            K
          </span>

          <span className="k4-site-header__brand-name">
            <strong>Klayton</strong>
            <small>Representações</small>
          </span>
        </Link>

        <nav
          className="k4-site-header__desktop-nav"
          aria-label="Navegação principal"
        >
          {navigationItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="k4-site-header__actions">
          <button
            className="k4-site-header__icon-button k4-site-header__search-toggle"
            type="button"
            aria-label={
              isSearchOpen
                ? 'Fechar busca'
                : 'Abrir busca'
            }
            aria-expanded={isSearchOpen}
            aria-controls="k4-site-search"
            onClick={() =>
              setIsSearchOpen(
                (currentValue) => !currentValue,
              )
            }
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
            >
              <circle
                cx="10.5"
                cy="10.5"
                r="5.75"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />

              <path
                d="m15 15 4.25 4.25"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="1.8"
              />
            </svg>
          </button>

          <Link
            className="k4-site-header__cart"
            to="/sacola"
            aria-label={`Sacola com ${totalItems} ${
              totalItems === 1 ? 'item' : 'itens'
            }`}
            onClick={closeNavigation}
          >
            <span className="k4-site-header__cart-icon">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
              >
                <path
                  d="M6.25 8.5h11.5l.85 11H5.4l.85-11Z"
                  fill="none"
                  stroke="currentColor"
                  strokeLinejoin="round"
                  strokeWidth="1.75"
                />

                <path
                  d="M9 8.5V6.75a3 3 0 0 1 6 0V8.5"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeWidth="1.75"
                />
              </svg>

              {totalItems > 0 && (
                <span
                  className="k4-site-header__cart-count"
                  aria-hidden="true"
                >
                  {totalItems > 99 ? '99+' : totalItems}
                </span>
              )}
            </span>

            <span className="k4-site-header__cart-text">
              Sacola
            </span>
          </Link>

          <button
            className="k4-site-header__menu-toggle"
            type="button"
            aria-label={
              isMenuOpen
                ? 'Fechar menu'
                : 'Abrir menu'
            }
            aria-expanded={isMenuOpen}
            aria-controls="k4-mobile-menu"
            onClick={() =>
              setIsMenuOpen(
                (currentValue) => !currentValue,
              )
            }
          >
            <span aria-hidden="true">
              {isMenuOpen ? '×' : '☰'}
            </span>
          </button>
        </div>
      </div>

      <div
        id="k4-site-search"
        className={`k4-site-search${
          isSearchOpen
            ? ' k4-site-search--open'
            : ''
        }`}
      >
        <form
          className="k4-container k4-site-search__form"
          action="/catalogo"
          method="get"
          role="search"
        >
          <label
            className="k4-visually-hidden"
            htmlFor="k4-header-search"
          >
            Buscar produtos no catálogo
          </label>

          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
          >
            <circle
              cx="10.5"
              cy="10.5"
              r="5.75"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            />

            <path
              d="m15 15 4.25 4.25"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          </svg>

          <input
            id="k4-header-search"
            name="busca"
            type="search"
            placeholder="Buscar produto, marca ou referência"
            autoComplete="off"
          />

          <button type="submit">
            Buscar
          </button>
        </form>
      </div>

      <div
        id="k4-mobile-menu"
        className={`k4-mobile-menu${
          isMenuOpen
            ? ' k4-mobile-menu--open'
            : ''
        }`}
        aria-hidden={!isMenuOpen}
      >
        <div className="k4-mobile-menu__panel">
          <div className="k4-mobile-menu__header">
            <span>Navegação</span>

            <button
              type="button"
              aria-label="Fechar menu"
              onClick={closeNavigation}
            >
              ×
            </button>
          </div>

          <nav
            className="k4-mobile-menu__links"
            aria-label="Navegação mobile"
          >
            {navigationItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={closeNavigation}
              >
                <span>{item.label}</span>
                <span aria-hidden="true">→</span>
              </a>
            ))}
          </nav>

          <Link
            className="k4-button k4-button--primary k4-mobile-menu__catalog"
            to="/catalogo"
            onClick={closeNavigation}
          >
            Abrir catálogo
          </Link>

          <p>
            Atendimento comercial para lojistas do Norte
            do Paraná.
          </p>
        </div>

        <button
          className="k4-mobile-menu__backdrop"
          type="button"
          aria-label="Fechar navegação"
          onClick={closeNavigation}
        />
      </div>
    </header>
  )
}
