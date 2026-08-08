import { Link } from 'react-router'
import type { SiteBanner } from '../../services/siteEditor'

export function SitePromoBanner({ banner }: { banner: SiteBanner }) {
  return (
    <section className="site-promo-banner" aria-label={banner.internalTitle}>
      <picture>
        {banner.mobileUrl && <source media="(max-width: 600px)" srcSet={banner.mobileUrl} />}
        <img src={banner.desktopUrl} alt={banner.altText} width="1440" height="480" loading="lazy" />
      </picture>
      {(banner.headline || banner.body || (banner.ctaLabel && banner.ctaUrl)) && (
        <div className="site-promo-banner__content">
          <div>
            {banner.headline && <strong className="site-promo-banner__headline">{banner.headline}</strong>}
            {banner.body && <p>{banner.body}</p>}
          </div>
          {banner.ctaLabel && banner.ctaUrl && <Link to={banner.ctaUrl}>{banner.ctaLabel}</Link>}
        </div>
      )}
    </section>
  )
}
