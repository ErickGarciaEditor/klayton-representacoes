import { type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useCart } from '../../context/useCart'
import { usePwaExperience } from '../system/PwaExperienceContext'

export function SiteHeader() {
  const { totalItems } = useCart()
  const navigate = useNavigate()
  const { isInstalled, openInstallDialog } = usePwaExperience()

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const search = String(formData.get('busca') ?? '').trim()

    navigate(search
      ? `/catalogo?busca=${encodeURIComponent(search)}`
      : '/catalogo')
  }

  return (
    <header className="ref-header">
      <div className="ref-header__top">
        <span>Atacado especializado em tabacaria e conveniência</span>
        <span>Condições comerciais para lojistas</span>
        <span>Atendimento no Norte do Paraná</span>
      </div>

      <div className="storefront-container ref-header__main">
        <Link className="ref-logo" to="/" aria-label="Klayton Representações — início">
          <strong>Klayton</strong><small>Representações</small>
        </Link>

        <nav className="ref-header__nav" aria-label="Navegação principal">
          <Link to="/catalogo">Catálogo</Link>
          <Link to="/atendimento">Atendimento</Link>
          {!isInstalled && (
            <button className="ref-header__install" type="button" onClick={openInstallDialog}>
              Instalar catálogo
            </button>
          )}
        </nav>

        <form className="ref-header__search" role="search" onSubmit={handleSearch}>
          <label className="k4-visually-hidden" htmlFor="header-search">Buscar no catálogo</label>
          <input id="header-search" name="busca" type="search" placeholder="Buscar produtos, marcas e categorias..." autoComplete="off" />
          <button type="submit" aria-label="Buscar">
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="m15 15 4.25 4.25" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8"/></svg>
          </button>
        </form>

        <Link className="ref-header__cart" to="/sacola" aria-label={`Sacola com ${totalItems} ${totalItems === 1 ? 'item' : 'itens'}`}>
          <span className="ref-header__cart-icon">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6.25 8.5h11.5l.85 11H5.4l.85-11Z" fill="none" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.75"/><path d="M9 8.5V6.75a3 3 0 0 1 6 0V8.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.75"/></svg>
            {totalItems > 0 && <span>{totalItems > 99 ? '99+' : totalItems}</span>}
          </span>
          <b>Sacola</b>
        </Link>
      </div>
    </header>
  )
}
