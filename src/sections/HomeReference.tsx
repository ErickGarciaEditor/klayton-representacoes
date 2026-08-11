import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ProductCard } from '../components/catalog/ProductCard'
import { useCart } from '../context/useCart'
import {
  getFeaturedPublicProducts,
  getPublicBrands,
  getPublicCategories,
  type PublicCategory,
  type PublicBrand,
} from '../services/catalog'
import type { Product } from '../types/catalog'
import { KLAYTON_WHATSAPP_NUMBER } from '../services/orders'
import {
  DEFAULT_HOME_CONFIG,
  getSiteBanners,
  getSitePageConfig,
  type HomeSiteConfig,
  type SiteBanner,
} from '../services/siteEditor'
import { SitePromoBanner } from '../components/site/SitePromoBanner'
import {
  KLAYTON_COMMERCIAL_EMAIL,
  KLAYTON_COMMERCIAL_EMAIL_URL,
} from '../config/company'

type LoadingState = 'loading' | 'success' | 'error'

interface HomeReferenceProps {
  configOverride?: HomeSiteConfig
  bannersOverride?: SiteBanner[]
}

export function HomeReference({ configOverride, bannersOverride }: HomeReferenceProps = {}) {
  const { addItem } = useCart()
  const navigate = useNavigate()
  const [categories, setCategories] = useState<PublicCategory[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [brands, setBrands] = useState<PublicBrand[]>([])
  const [status, setStatus] = useState<LoadingState>('loading')
  const [siteConfig, setSiteConfig] = useState<HomeSiteConfig>(DEFAULT_HOME_CONFIG)
  const [banners, setBanners] = useState<SiteBanner[]>([])

  useEffect(() => {
    let active = true

    async function loadStorefront() {
      try {
        const [categoriesResult, productsResult, brandsResult, configResult, bannersResult] =
          await Promise.allSettled([
            getPublicCategories(),
            getFeaturedPublicProducts(8),
            getPublicBrands(),
            getSitePageConfig('home'),
            getSiteBanners(),
          ])

        if (!active) return

        if (productsResult.status === 'rejected') {
          setStatus('error')
          return
        }

        setCategories(
          categoriesResult.status === 'fulfilled'
            ? categoriesResult.value.slice(0, 6)
            : [],
        )
        setProducts(productsResult.value)
        if (brandsResult.status === 'fulfilled') setBrands(brandsResult.value)
        if (configResult.status === 'fulfilled' && configResult.value.page === 'home') {
          setSiteConfig(configResult.value)
        }
        if (bannersResult.status === 'fulfilled') setBanners(bannersResult.value)
        setStatus('success')
      } catch {
        if (active) setStatus('error')
      }
    }

    void loadStorefront()
    return () => { active = false }
  }, [])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const search = String(formData.get('busca') ?? '').trim()

    navigate(search
      ? `/catalogo?busca=${encodeURIComponent(search)}`
      : '/catalogo')
  }

  const effectiveConfig = configOverride ?? siteConfig
  const effectiveBanners = bannersOverride ?? banners

  return (
    <div className="storefront">
      <div className="storefront-container storefront-main">
        <form className="storefront-search" role="search" onSubmit={handleSearch}>
          <label className="k4-visually-hidden" htmlFor="home-search">Buscar produtos</label>
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="m15 15 4.25 4.25" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8"/></svg>
          <input id="home-search" name="busca" type="search" placeholder="Buscar produtos, marcas e categorias..." autoComplete="off" />
          <button type="submit">Buscar</button>
        </form>

        {effectiveConfig.sections.map((section) => {
          if (!section.enabled) return null
          if (section.type === 'hero') return <section className={`storefront-hero storefront-hero--align-${effectiveConfig.heroAlignment} storefront-hero--portrait-${effectiveConfig.heroPortraitPosition} storefront-hero--overlay-${effectiveConfig.heroOverlay}`} aria-labelledby="storefront-title" key={section.id}>
          <div className="storefront-hero__content">
            <span className="storefront-eyebrow">Distribuidor atacadista</span>
            <h1 id="storefront-title">{effectiveConfig.heroTitle}</h1>
            <p>{effectiveConfig.heroText}</p>
            <Link className="storefront-button storefront-button--accent" to="/catalogo">
              {effectiveConfig.heroCtaLabel} <span aria-hidden="true">→</span>
            </Link>
            {effectiveConfig.heroSecondaryCtaLabel && (
              <Link className="storefront-button storefront-button--secondary" to={effectiveConfig.heroSecondaryCtaUrl}>
                {effectiveConfig.heroSecondaryCtaLabel}
              </Link>
            )}
          </div>

          <picture className="storefront-hero__portrait">
            <source
              media="(max-width: 480px)"
              srcSet="/images/klayton-representante-360.jpg"
            />
            <img
              src="/images/klayton-representante-640.jpg"
              alt="Klayton, representante comercial."
              width="640"
              height="641"
              loading="eager"
              decoding="async"
              fetchPriority="high"
            />
          </picture>
        </section>
          if (section.type === 'promo_banner') {
            const banner = effectiveBanners.find((item) => item.id === section.bannerId)
            return banner ? <div className={`site-promo-banner-wrap site-promo-banner-wrap--${section.variant ?? 'grid'}`} key={section.id}><SitePromoBanner banner={banner} /></div> : null
          }
          if (section.type === 'categories' && status !== 'error') return <section className={`storefront-categories storefront-categories--${section.variant ?? 'horizontal'}`} id="categorias" aria-label="Categorias" key={section.id}>
            {section.title && <header className="storefront-heading"><h2>{section.title}</h2>{section.subtitle && <p>{section.subtitle}</p>}</header>}
            <div className="storefront-category-track">
              {status === 'loading'
                ? Array.from({ length: 6 }).map((_, index) => <div className="storefront-category storefront-category--loading" key={index} />)
                : categories.slice(0, section.limit ?? 6).map((category) => <Link key={category.id} className="storefront-category" to={`/catalogo?categoria=${encodeURIComponent(category.id)}`}><strong>{category.name}</strong><span aria-hidden="true">→</span></Link>)}
            </div>
          </section>
          if (section.type === 'featured_products' && status !== 'error') return <section className={`storefront-section storefront-products storefront-products--${section.variant ?? 'grid'}`} key={section.id}>
            <header className="storefront-heading"><div><h2>{section.title || 'Mais pedidos'}</h2>{section.subtitle && <p>{section.subtitle}</p>}</div><Link to="/catalogo">Ver catálogo completo <span aria-hidden="true">→</span></Link></header>
            {status === 'loading' ? <div className="storefront-product-grid">{Array.from({ length: 4 }).map((_, index) => <div className="storefront-product-loading" key={index} />)}</div>
              : products.length > 0 ? <div className="storefront-product-grid">{products.slice(0, section.limit ?? 8).map((product) => <ProductCard key={product.id} product={product} onAddToCart={addItem} />)}</div>
                : <div className="storefront-empty">Nenhum produto disponível no momento.</div>}
            <Link className="storefront-products__mobile-all" to="/catalogo">Ver mais produtos <span aria-hidden="true">⌄</span></Link>
          </section>
          if (section.type === 'featured_brands' && status !== 'error') return <section className={`storefront-brands storefront-brands--${section.variant ?? 'horizontal'}`} key={section.id}>
            <header className="storefront-heading"><h2>{section.title || 'Marcas em destaque'}</h2></header>
            <div className="storefront-brand-track">{brands.slice(0, section.limit ?? 6).map((brand) => <Link key={brand.id} to={`/catalogo?marca=${encodeURIComponent(brand.id)}`}>{brand.name}</Link>)}</div>
          </section>
          if (section.type === 'contact') return <section className={`storefront-contact storefront-contact--${section.variant ?? 'compact'}`} id="atendimento" key={section.id}>
            <div><span aria-hidden="true">○</span><p><strong>{section.title || 'Precisa de ajuda com seu pedido?'}</strong>{section.subtitle || 'Fale diretamente com Klayton pelo WhatsApp.'}<a className="storefront-contact__email" href={KLAYTON_COMMERCIAL_EMAIL_URL}>{KLAYTON_COMMERCIAL_EMAIL}</a></p></div>
            <a className="storefront-button storefront-button--accent" href={`https://wa.me/${KLAYTON_WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer">Falar com Klayton <span aria-hidden="true">→</span></a>
          </section>
          return null
        })}

        {status === 'error' && (
          <div className="storefront-offline" role="status">
            <strong>Não foi possível carregar os produtos.</strong>
            <span>
              {navigator.onLine
                ? 'Tente novamente em alguns instantes.'
                : 'Reconecte-se para acessar categorias, produtos e imagens.'}
            </span>
          </div>
        )}

      </div>
    </div>
  )
}
