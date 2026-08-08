(() => {
  const manifest = document.createElement('link')
  manifest.id = 'pwa-manifest'
  manifest.rel = 'manifest'

  const appleIcon = document.createElement('link')
  appleIcon.id = 'pwa-apple-touch-icon'
  appleIcon.rel = 'apple-touch-icon'

  const favicon = document.createElement('link')
  favicon.id = 'pwa-favicon'
  favicon.rel = 'icon'
  favicon.type = 'image/svg+xml'

  window.__applyKlaytonPwaContext = (isAdmin) => {
    manifest.href = isAdmin ? '/manifest-admin.webmanifest' : '/manifest.webmanifest'
    appleIcon.href = isAdmin ? '/pwa/admin-apple-touch-icon.png' : '/pwa/apple-touch-icon.png'
    favicon.href = isAdmin ? '/favicon-admin-20260808.svg' : '/favicon-public-20260808.svg'
    document.querySelector('meta[name="apple-mobile-web-app-title"]').content = isAdmin ? 'Klayton Admin' : 'Klayton Catálogo'
    document.getElementById('pwa-theme-color').content = isAdmin ? '#071c39' : '#061c3a'
    document.title = isAdmin ? 'Klayton Admin' : 'Klayton Representações | Catálogo comercial'
  }

  const isAdmin = location.pathname === '/admin' || location.pathname.startsWith('/admin/')
  window.__applyKlaytonPwaContext(isAdmin)
  document.head.append(manifest, appleIcon, favicon)
})()
