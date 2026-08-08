import { Seo } from '../components/Seo'
import { SiteHeader } from '../components/layout/SiteHeader'
import { SiteFooter } from '../components/layout/SiteFooter'
import { CatalogSection } from '../sections/CatalogSection'
import { SitePromoBanner } from '../components/site/SitePromoBanner'
import {
  DEFAULT_CATALOG_CONFIG,
  getSiteBanners,
  getSitePageConfig,
  type CatalogSiteConfig,
  type SiteBanner,
} from '../services/siteEditor'

export function CatalogPage() {
  const [config, setConfig] = useState<CatalogSiteConfig>(DEFAULT_CATALOG_CONFIG)
  const [banners, setBanners] = useState<SiteBanner[]>([])

  useEffect(() => {
    let active = true
    void Promise.all([getSitePageConfig('catalog'), getSiteBanners()]).then(([nextConfig, nextBanners]) => {
      if (!active) return
      if (nextConfig.page === 'catalog') setConfig(nextConfig)
      setBanners(nextBanners)
    })
    return () => { active = false }
  }, [])

  const banner = config.bannerEnabled
    ? banners.find((item) => item.id === config.bannerId)
    : undefined

  return (
    <div className="site-shell catalog-page-v2 k3-app">
      <Seo
        title="Catálogo de produtos | Klayton Representações"
        description="Pesquise produtos por nome, referência, marca, categoria e forma de venda no catálogo da Klayton Representações."
      />

      <SiteHeader />

      <main>
        {banner && <div className="k3-container catalog-page-banner"><SitePromoBanner banner={banner} /></div>}
        {config.noticeEnabled && config.noticeText && <p className="catalog-editorial-notice">{config.noticeText}</p>}
        <div className={`catalog-density catalog-density--${config.density}`}>
          <CatalogSection title={config.title} subtitle={config.subtitle} />
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
import { useEffect, useState } from 'react'
