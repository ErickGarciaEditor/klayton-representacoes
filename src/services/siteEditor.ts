import { supabase } from '../lib/supabase'

export type SitePage = 'home' | 'catalog'
export type HomeSectionType = 'hero' | 'promo_banner' | 'categories' | 'featured_products' | 'featured_brands' | 'contact'
export type SectionVariant = 'grid' | 'horizontal' | 'compact'

export interface SiteSectionConfig {
  id: string
  type: HomeSectionType
  enabled: boolean
  bannerId?: string
  variant?: SectionVariant
  title?: string
  subtitle?: string
  itemIds?: string[]
  limit?: number
}

export interface HomeSiteConfig {
  page: 'home'
  heroTitle: string
  heroText: string
  heroCtaLabel: string
  heroSecondaryCtaLabel: string
  heroSecondaryCtaUrl: string
  heroAlignment: 'left' | 'center'
  heroPortraitPosition: 'right' | 'center'
  heroOverlay: 'soft' | 'strong'
  sections: SiteSectionConfig[]
}

export interface CatalogSiteConfig {
  page: 'catalog'
  title: string
  subtitle: string
  bannerEnabled: boolean
  bannerId: string | null
  noticeEnabled: boolean
  noticeText: string
  density: 'compact' | 'comfortable' | 'visual'
}

export type SitePageConfig = HomeSiteConfig | CatalogSiteConfig

export interface SiteBanner {
  id: string
  internalTitle: string
  desktopUrl: string
  mobileUrl: string | null
  altText: string
  body: string
  headline: string
  ctaLabel: string
  ctaUrl: string
  active: boolean
  startsAt: string | null
  endsAt: string | null
  priority: number
}

export interface SitePageVersion {
  id: string
  page: SitePage
  source: 'publish' | 'rollback'
  createdAt: string
  createdBy: string | null
  summary: string
}

export const DEFAULT_HOME_CONFIG: HomeSiteConfig = {
  page: 'home',
  heroTitle: 'Tudo para sua loja em um só lugar.',
  heroText: 'Produtos para lojistas, com atendimento comercial no Norte do Paraná.',
  heroCtaLabel: 'Explorar catálogo',
  heroSecondaryCtaLabel: '',
  heroSecondaryCtaUrl: '/atendimento',
  heroAlignment: 'left',
  heroPortraitPosition: 'right',
  heroOverlay: 'soft',
  sections: [
    { id: 'hero', type: 'hero', enabled: true },
    { id: 'categories', type: 'categories', enabled: true, variant: 'horizontal', title: 'Categorias', limit: 6 },
    { id: 'featured-products', type: 'featured_products', enabled: true, variant: 'grid', title: 'Mais pedidos', limit: 8 },
    { id: 'contact', type: 'contact', enabled: true, title: 'Precisa de ajuda com seu pedido?', subtitle: 'Fale diretamente com Klayton pelo WhatsApp.' },
  ],
}

export const DEFAULT_CATALOG_CONFIG: CatalogSiteConfig = {
  page: 'catalog',
  title: 'Catálogo de produtos',
  subtitle: 'Encontre produtos por nome, referência, marca ou categoria.',
  bannerEnabled: false,
  bannerId: null,
  noticeEnabled: false,
  noticeText: '',
  density: 'comfortable',
}

const allowedSections = new Set<HomeSectionType>([
  'hero', 'promo_banner', 'categories', 'featured_products', 'featured_brands', 'contact',
])
const allowedVariants = new Set<SectionVariant>(['grid', 'horizontal', 'compact'])

function cleanText(value: unknown, fallback: string, max: number): string {
  return typeof value === 'string' && value.trim()
    ? value.trim().slice(0, max)
    : fallback
}

export function validateSiteConfig(page: SitePage, value: unknown): SitePageConfig {
  if (!value || typeof value !== 'object') {
    return page === 'home' ? DEFAULT_HOME_CONFIG : DEFAULT_CATALOG_CONFIG
  }
  const raw = value as Record<string, unknown>
  if (page === 'catalog') {
    return {
      page: 'catalog',
      title: cleanText(raw.title, DEFAULT_CATALOG_CONFIG.title, 100),
      subtitle: cleanText(raw.subtitle, DEFAULT_CATALOG_CONFIG.subtitle, 220),
      bannerEnabled: raw.bannerEnabled === true,
      bannerId: typeof raw.bannerId === 'string' ? raw.bannerId : null,
      noticeEnabled: raw.noticeEnabled === true,
      noticeText: cleanText(raw.noticeText, '', 160),
      density: raw.density === 'compact' || raw.density === 'visual' ? raw.density : 'comfortable',
    }
  }
  const rawSections = Array.isArray(raw.sections) ? raw.sections : []
  const seen = new Set<HomeSectionType>()
  let bannerCount = 0
  const sections = rawSections.flatMap<SiteSectionConfig>((item) => {
    if (!item || typeof item !== 'object') return []
    const section = item as Record<string, unknown>
    const type = section.type as HomeSectionType
    if (!allowedSections.has(type)) return []
    if (type === 'promo_banner') {
      bannerCount += 1
      if (bannerCount > 3) return []
    } else {
      if (seen.has(type)) return []
      seen.add(type)
    }
    const id = typeof section.id === 'string' && section.id.trim()
      ? section.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60)
      : `${type}-${bannerCount || 1}`
    return [{
      id,
      type,
      enabled: type === 'hero' || type === 'contact' ? true : section.enabled !== false,
      variant: allowedVariants.has(section.variant as SectionVariant) ? section.variant as SectionVariant : 'grid',
      title: cleanText(section.title, '', 80),
      subtitle: cleanText(section.subtitle, '', 180),
      itemIds: Array.isArray(section.itemIds)
        ? [...new Set(section.itemIds.filter((item): item is string => typeof item === 'string'))].slice(0, 12)
        : [],
      limit: Math.max(1, Math.min(12, Number(section.limit) || 6)),
      ...(type === 'promo_banner' && typeof section.bannerId === 'string'
        ? { bannerId: section.bannerId }
        : {}),
    }]
  })
  for (const fallback of DEFAULT_HOME_CONFIG.sections) {
    if (!seen.has(fallback.type) && fallback.type !== 'promo_banner') sections.push({ ...fallback })
  }
  return {
    page: 'home',
    heroTitle: cleanText(raw.heroTitle, DEFAULT_HOME_CONFIG.heroTitle, 100),
    heroText: cleanText(raw.heroText, DEFAULT_HOME_CONFIG.heroText, 220),
    heroCtaLabel: cleanText(raw.heroCtaLabel, DEFAULT_HOME_CONFIG.heroCtaLabel, 40),
    heroSecondaryCtaLabel: cleanText(raw.heroSecondaryCtaLabel, '', 40),
    heroSecondaryCtaUrl: typeof raw.heroSecondaryCtaUrl === 'string' && raw.heroSecondaryCtaUrl.startsWith('/') && !raw.heroSecondaryCtaUrl.startsWith('//') ? raw.heroSecondaryCtaUrl.slice(0, 160) : '/atendimento',
    heroAlignment: raw.heroAlignment === 'center' ? 'center' : 'left',
    heroPortraitPosition: raw.heroPortraitPosition === 'center' ? 'center' : 'right',
    heroOverlay: raw.heroOverlay === 'strong' ? 'strong' : 'soft',
    sections,
  }
}

export async function getSitePageConfig(
  page: SitePage,
  status: 'draft' | 'published' = 'published',
): Promise<SitePageConfig> {
  const { data, error } = await supabase
    .from('site_page_configs')
    .select('config')
    .eq('page', page)
    .eq('status', status)
    .maybeSingle()
  if (error) return page === 'home' ? DEFAULT_HOME_CONFIG : DEFAULT_CATALOG_CONFIG
  return validateSiteConfig(page, data?.config)
}

export async function saveSiteDraft(page: SitePage, config: SitePageConfig): Promise<void> {
  const safeConfig = validateSiteConfig(page, config)
  const { data: userData } = await supabase.auth.getUser()
  if (!userData.user) throw new Error('Sessão administrativa expirada.')
  const { error } = await supabase.from('site_page_configs').upsert({
    page, status: 'draft', config: safeConfig, updated_by: userData.user.id,
  }, { onConflict: 'page,status' })
  if (error) throw new Error(`Não foi possível salvar o rascunho: ${error.message}`)
}

export async function publishSitePage(page: SitePage): Promise<void> {
  const { error } = await supabase.rpc('publish_site_page', { target_page: page })
  if (error) throw new Error(`Não foi possível publicar: ${error.message}`)
}

export async function getSiteVersions(): Promise<SitePageVersion[]> {
  const { data, error } = await supabase.from('site_page_versions')
    .select('id,page,source,summary,created_by,created_at').order('created_at', { ascending: false }).limit(30)
  if (error) throw new Error(`Não foi possível carregar o histórico: ${error.message}`)
  return (data ?? []).map((row) => ({ id: row.id, page: row.page, source: row.source, summary: row.summary, createdBy: row.created_by, createdAt: row.created_at }))
}

export async function restoreSiteVersion(versionId: string): Promise<void> {
  const { error } = await supabase.rpc('restore_site_page_version', { version_id: versionId })
  if (error) throw new Error(`Não foi possível restaurar: ${error.message}`)
}

export async function getSiteBanners(admin = false): Promise<SiteBanner[]> {
  let query = supabase.from('site_banners').select('*').order('priority', { ascending: false }).order('created_at', { ascending: false })
  if (!admin) query = query.eq('active', true)
  const { data, error } = await query
  if (error) return []
  return (data ?? []).map((row) => ({
    id: row.id,
    internalTitle: row.internal_title,
    desktopUrl: supabase.storage.from('site-banners').getPublicUrl(row.desktop_storage_path).data.publicUrl,
    mobileUrl: row.mobile_storage_path
      ? supabase.storage.from('site-banners').getPublicUrl(row.mobile_storage_path).data.publicUrl
      : null,
    altText: row.alt_text,
    body: row.body,
    headline: row.headline,
    ctaLabel: row.cta_label,
    ctaUrl: row.cta_url,
    active: row.active,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    priority: row.priority,
  }))
}

async function validateBannerImage(file: File, variant: 'desktop' | 'mobile'): Promise<void> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowed.includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error('Use JPG, PNG ou WebP com até 5 MB.')
  }
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
  const webp = new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  if ((file.type === 'image/jpeg' && !jpeg) || (file.type === 'image/png' && !png) || (file.type === 'image/webp' && !webp)) {
    throw new Error('O conteúdo não corresponde ao tipo da imagem.')
  }
  const bitmap = await createImageBitmap(file)
  const validDimensions = variant === 'desktop'
    ? bitmap.width >= 900 && bitmap.width / bitmap.height >= 2.5
    : bitmap.width >= 600 && bitmap.width / bitmap.height >= 1.15
  bitmap.close()
  if (!validDimensions) {
    throw new Error(
      variant === 'desktop'
        ? 'A imagem desktop deve ter ao menos 900 px de largura e proporção próxima de 3:1.'
        : 'A imagem mobile deve ter ao menos 600 px de largura e proporção próxima de 4:3.',
    )
  }
}

export interface CreateBannerInput {
  internalTitle: string
  desktopFile: File
  mobileFile: File | null
  altText: string
  body: string
  headline: string
  ctaLabel: string
  ctaUrl: string
  active: boolean
  startsAt: string
  endsAt: string
  priority: number
}

export async function createSiteBanner(input: CreateBannerInput): Promise<void> {
  await validateBannerImage(input.desktopFile, 'desktop')
  if (input.mobileFile) await validateBannerImage(input.mobileFile, 'mobile')
  if (input.ctaUrl && (!input.ctaUrl.startsWith('/') || input.ctaUrl.startsWith('//'))) {
    throw new Error('O CTA deve usar uma rota interna iniciada por /.')
  }
  const { data: userData } = await supabase.auth.getUser()
  const user = userData.user
  if (!user) throw new Error('Sessão administrativa expirada.')
  const prefix = `${user.id}/${crypto.randomUUID()}`
  const extension = (file: File) => file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const desktopPath = `${prefix}-desktop.${extension(input.desktopFile)}`
  const mobilePath = input.mobileFile ? `${prefix}-mobile.${extension(input.mobileFile)}` : null
  const uploaded: string[] = []
  try {
    const desktopUpload = await supabase.storage.from('site-banners').upload(desktopPath, input.desktopFile, { upsert: false })
    if (desktopUpload.error) throw desktopUpload.error
    uploaded.push(desktopPath)
    if (input.mobileFile && mobilePath) {
      const mobileUpload = await supabase.storage.from('site-banners').upload(mobilePath, input.mobileFile, { upsert: false })
      if (mobileUpload.error) throw mobileUpload.error
      uploaded.push(mobilePath)
    }
    const { error } = await supabase.from('site_banners').insert({
      internal_title: input.internalTitle.trim(), desktop_storage_path: desktopPath,
      mobile_storage_path: mobilePath, alt_text: input.altText.trim(), headline: input.headline.trim(), body: input.body.trim(),
      cta_label: input.ctaLabel.trim(), cta_url: input.ctaUrl.trim(), active: input.active,
      starts_at: input.startsAt || null, ends_at: input.endsAt || null,
      priority: Math.max(0, Math.min(100, Math.round(input.priority))), created_by: user.id,
    })
    if (error) throw error
  } catch (error) {
    if (uploaded.length) await supabase.storage.from('site-banners').remove(uploaded)
    throw new Error(
      error instanceof Error ? error.message : 'Não foi possível criar o banner.',
      { cause: error },
    )
  }
}

export async function setSiteBannerActive(id: string, active: boolean): Promise<void> {
  const { error } = await supabase.from('site_banners').update({ active }).eq('id', id)
  if (error) throw new Error(`Não foi possível alterar o banner: ${error.message}`)
}

export async function deleteSiteBanner(id: string): Promise<void> {
  const { data, error } = await supabase.from('site_banners')
    .select('desktop_storage_path,mobile_storage_path').eq('id', id).maybeSingle()
  if (error || !data) throw new Error('Banner não encontrado.')
  const { error: deleteError } = await supabase.from('site_banners').delete().eq('id', id)
  if (deleteError) throw new Error(`Não foi possível remover o banner: ${deleteError.message}`)
  const paths = [data.desktop_storage_path, data.mobile_storage_path].filter((path): path is string => Boolean(path))
  if (paths.length) await supabase.storage.from('site-banners').remove(paths)
}
