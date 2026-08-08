import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { SiteFooter } from '../../components/layout/SiteFooter'
import { SiteHeader } from '../../components/layout/SiteHeader'
import { SitePromoBanner } from '../../components/site/SitePromoBanner'
import { CatalogSection } from '../../sections/CatalogSection'
import { HomeReference } from '../../sections/HomeReference'
import {
  DEFAULT_CATALOG_CONFIG,
  DEFAULT_HOME_CONFIG,
  getSiteBanners,
  getSitePageConfig,
  type CatalogSiteConfig,
  type HomeSiteConfig,
  type SiteBanner,
} from '../../services/siteEditor'

export function AdminSitePreview() {
  const { page } = useParams()
  const previewPage = page === 'catalog' ? 'catalog' : 'home'
  const [home, setHome] = useState<HomeSiteConfig>(DEFAULT_HOME_CONFIG)
  const [catalog, setCatalog] = useState<CatalogSiteConfig>(DEFAULT_CATALOG_CONFIG)
  const [banners, setBanners] = useState<SiteBanner[]>([])
  const [device, setDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile')

  useEffect(() => {
    let active = true
    void Promise.all([getSitePageConfig(previewPage, 'draft'), getSiteBanners(true)]).then(([config, nextBanners]) => {
      if (!active) return
      if (config.page === 'home') setHome(config)
      else setCatalog(config)
      setBanners(nextBanners)
    })
    return () => { active = false }
  }, [previewPage])

  const banner = catalog.bannerEnabled ? banners.find((item) => item.id === catalog.bannerId) : undefined

  return (
    <div className={`site-preview-shell site-preview-shell--${device}`}>
      <aside><strong>Preview do rascunho · {previewPage === 'home' ? 'Home' : 'Catálogo'}</strong><div role="group" aria-label="Tamanho do preview"><button type="button" aria-pressed={device === 'mobile'} onClick={() => setDevice('mobile')}>Mobile</button><button type="button" aria-pressed={device === 'tablet'} onClick={() => setDevice('tablet')}>Tablet</button><button type="button" aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>Desktop</button></div><Link to="/admin/site">Voltar ao editor</Link></aside>
      <div className="site-preview-shell__viewport">
      <SiteHeader />
      <main>
        {previewPage === 'home'
          ? <HomeReference configOverride={home} bannersOverride={banners} />
          : <>{banner && <div className="k3-container catalog-page-banner"><SitePromoBanner banner={banner} /></div>}{catalog.noticeEnabled && catalog.noticeText && <p className="catalog-editorial-notice">{catalog.noticeText}</p>}<div className={`catalog-density catalog-density--${catalog.density}`}><CatalogSection title={catalog.title} subtitle={catalog.subtitle} /></div></>}
      </main>
      <SiteFooter />
      </div>
    </div>
  )
}
