import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AdminShell } from '../../components/admin/AdminShell'
import {
  createSiteBanner,
  DEFAULT_CATALOG_CONFIG,
  DEFAULT_HOME_CONFIG,
  deleteSiteBanner,
  getSiteBanners,
  getSitePageConfig,
  getSiteVersions,
  publishSitePage,
  restoreSiteVersion,
  saveSiteDraft,
  setSiteBannerActive,
  type CatalogSiteConfig,
  type CreateBannerInput,
  type HomeSiteConfig,
  type SiteBanner,
  type SitePage,
  type SitePageVersion,
  type SiteSectionConfig,
} from '../../services/siteEditor'

type Tab = 'home' | 'catalog' | 'banners' | 'history'
type PageState = 'clean' | 'dirty' | 'saving' | 'saved' | 'publishing' | 'published'

const tabLabels: Record<Tab, string> = {
  home: 'Home', catalog: 'Catálogo', banners: 'Banners', history: 'Histórico',
}

const sectionLabels = {
  hero: 'Hero principal', promo_banner: 'Banner promocional', categories: 'Categorias',
  featured_products: 'Produtos em destaque', featured_brands: 'Marcas em destaque', contact: 'Atendimento',
} as const

const emptyBanner: Omit<CreateBannerInput, 'desktopFile' | 'mobileFile'> = {
  internalTitle: '', altText: '', headline: '', body: '', ctaLabel: '', ctaUrl: '',
  active: false, startsAt: '', endsAt: '', priority: 0,
}

function FieldGroup({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return <fieldset className="site-editor-field-group"><legend>{title}</legend>{description && <p>{description}</p>}<div>{children}</div></fieldset>
}

function pageStateLabel(state: PageState): string {
  if (state === 'saving') return 'Salvando…'
  if (state === 'publishing') return 'Publicando…'
  if (state === 'saved') return 'Rascunho salvo'
  if (state === 'published') return 'Publicado'
  if (state === 'dirty') return 'Alterações não salvas'
  return 'Sem alterações pendentes'
}

interface EditorActionsProps {
  page: SitePage
  state: PageState
  busy: boolean
  onSave: () => void
  onPublish: () => void
}

function EditorActions({ page, state, busy, onSave, onPublish }: EditorActionsProps) {
  const dirty = state === 'dirty'
  return <div className="site-editor-actions" aria-label="Ações do editor">
    <span className={dirty ? 'is-dirty' : ''}>{pageStateLabel(state)}</span>
    <Link className="button button--secondary" aria-disabled={dirty} title={dirty ? 'Salve o rascunho para atualizar o preview.' : undefined} onClick={(event) => { if (dirty) event.preventDefault() }} to={`/admin/site/preview/${page}`} target="_blank">Pré-visualizar</Link>
    <button type="button" disabled={busy || !dirty} onClick={onSave}>Salvar rascunho</button>
    <button className="button button--primary" type="button" disabled={busy || dirty} title={dirty ? 'Salve o rascunho antes de publicar.' : undefined} onClick={onPublish}>Publicar</button>
  </div>
}

export function AdminSiteEditor() {
  const [tab, setTab] = useState<Tab>('home')
  const [home, setHome] = useState<HomeSiteConfig>(DEFAULT_HOME_CONFIG)
  const [catalog, setCatalog] = useState<CatalogSiteConfig>(DEFAULT_CATALOG_CONFIG)
  const [homeState, setHomeState] = useState<PageState>('clean')
  const [catalogState, setCatalogState] = useState<PageState>('clean')
  const [banners, setBanners] = useState<SiteBanner[]>([])
  const [versions, setVersions] = useState<SitePageVersion[]>([])
  const [bannerForm, setBannerForm] = useState(emptyBanner)
  const [desktopFile, setDesktopFile] = useState<File | null>(null)
  const [mobileFile, setMobileFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')

  const bannerPreviewUrl = useMemo(() => desktopFile ? URL.createObjectURL(desktopFile) : '', [desktopFile])
  useEffect(() => () => { if (bannerPreviewUrl) URL.revokeObjectURL(bannerPreviewUrl) }, [bannerPreviewUrl])

  async function reload() {
    const [homeDraft, catalogDraft, nextBanners, nextVersions] = await Promise.all([
      getSitePageConfig('home', 'draft'), getSitePageConfig('catalog', 'draft'),
      getSiteBanners(true), getSiteVersions(),
    ])
    if (homeDraft.page === 'home') setHome(homeDraft)
    if (catalogDraft.page === 'catalog') setCatalog(catalogDraft)
    setBanners(nextBanners); setVersions(nextVersions)
  }

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const [homeDraft, catalogDraft, nextBanners, nextVersions] = await Promise.all([
          getSitePageConfig('home', 'draft'), getSitePageConfig('catalog', 'draft'),
          getSiteBanners(true), getSiteVersions(),
        ])
        if (!active) return
        if (homeDraft.page === 'home') setHome(homeDraft)
        if (catalogDraft.page === 'catalog') setCatalog(catalogDraft)
        setBanners(nextBanners); setVersions(nextVersions)
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Falha ao carregar o editor.')
      }
    }
    void load()
    return () => { active = false }
  }, [])

  function updateHome(next: HomeSiteConfig | ((current: HomeSiteConfig) => HomeSiteConfig)) {
    setHome(next); setHomeState('dirty'); setFeedback('')
  }

  function updateCatalog(next: CatalogSiteConfig) {
    setCatalog(next); setCatalogState('dirty'); setFeedback('')
  }

  async function run(action: () => Promise<void>, message: string) {
    if (busy) return
    setBusy(true); setError(''); setFeedback('')
    try { await action(); setFeedback(message); await reload() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.') }
    finally { setBusy(false) }
  }

  async function saveDraft(page: SitePage) {
    if (busy) return
    const setState = page === 'home' ? setHomeState : setCatalogState
    setState('saving'); setBusy(true); setError(''); setFeedback('')
    try {
      await saveSiteDraft(page, page === 'home' ? home : catalog)
      setState('saved'); setFeedback(`Rascunho ${page === 'home' ? 'da Home' : 'do Catálogo'} salvo.`)
    } catch (cause) {
      setState('dirty'); setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally { setBusy(false) }
  }

  async function confirmPublish(page: SitePage) {
    if (!window.confirm('Publicar alterações no site?')) return
    const setState = page === 'home' ? setHomeState : setCatalogState
    setState('publishing'); setBusy(true); setError(''); setFeedback('')
    try {
      await publishSitePage(page)
      setState('published'); setFeedback(`${page === 'home' ? 'Home' : 'Catálogo'} publicado com sucesso.`)
      await reload()
    } catch (cause) {
      setState('saved'); setError(cause instanceof Error ? cause.message : 'Não foi possível publicar.')
    } finally { setBusy(false) }
  }

  function moveSection(index: number, direction: -1 | 1) {
    updateHome((current) => {
      const target = index + direction
      if (target < 0 || target >= current.sections.length) return current
      const sections = [...current.sections]
      ;[sections[index], sections[target]] = [sections[target], sections[index]]
      return { ...current, sections }
    })
  }

  function updateSection(id: string, patch: Partial<SiteSectionConfig>) {
    updateHome({ ...home, sections: home.sections.map((section) => section.id === id ? { ...section, ...patch } : section) })
  }

  function addSection(type: 'promo_banner' | 'featured_brands') {
    if (type === 'promo_banner' && home.sections.filter((section) => section.type === type).length >= 3) {
      setError('A Home aceita no máximo três banners promocionais.'); return
    }
    if (type === 'featured_brands' && home.sections.some((section) => section.type === type)) {
      setError('O bloco de marcas já foi adicionado.'); return
    }
    updateHome({ ...home, sections: [...home.sections, {
      id: `${type}-${crypto.randomUUID().slice(0, 8)}`, type, enabled: true,
      variant: type === 'promo_banner' ? 'grid' : 'horizontal',
      title: type === 'featured_brands' ? 'Marcas em destaque' : '', limit: 6,
    }] })
  }

  function restoreDefault(page: SitePage) {
    if (!window.confirm('Restaurar o layout padrão neste rascunho?')) return
    if (page === 'home') updateHome(structuredClone(DEFAULT_HOME_CONFIG))
    else updateCatalog(structuredClone(DEFAULT_CATALOG_CONFIG))
    setFeedback('Layout padrão carregado. Salve o rascunho para manter esta alteração.')
  }

  async function handleBannerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!desktopFile) { setError('Selecione a imagem desktop.'); return }
    await run(async () => {
      await createSiteBanner({ ...bannerForm, desktopFile, mobileFile })
      setBannerForm(emptyBanner); setDesktopFile(null); setMobileFile(null); event.currentTarget.reset()
    }, 'Banner criado. Agora você pode vinculá-lo à Home ou ao Catálogo.')
  }

  return <AdminShell eyebrow="Conteúdo" title="Personalizar site" description="Edite o conteúdo e publique quando estiver pronto.">
    <div className="site-editor-intro"><div><strong>Editor do site público</strong><span>As mudanças só aparecem para clientes depois da publicação.</span></div>{(['dirty', 'saved'] as PageState[]).includes(homeState) || (['dirty', 'saved'] as PageState[]).includes(catalogState) ? <em>Alterações não publicadas</em> : null}</div>

    <nav className="site-editor-tabs" aria-label="Áreas do editor">
      {(Object.keys(tabLabels) as Tab[]).map((item) => <button key={item} type="button" aria-pressed={tab === item} onClick={() => setTab(item)}>{tabLabels[item]}{item === 'home' && (homeState === 'dirty' || homeState === 'saved') ? ' •' : item === 'catalog' && (catalogState === 'dirty' || catalogState === 'saved') ? ' •' : ''}</button>)}
    </nav>
    {feedback && <p className="site-editor-feedback" role="status">{feedback}</p>}
    {error && <p className="site-editor-feedback site-editor-feedback--error" role="alert">{error}</p>}

    {tab === 'home' && <section className="site-editor-workspace" aria-labelledby="site-editor-home-title">
      <header><div><p className="eyebrow">Página pública</p><h2 id="site-editor-home-title">Home</h2><span>Organize os blocos e abra somente o que deseja editar.</span></div></header>
      <div className="site-editor-blocks">
        {home.sections.map((section, index) => <details className="site-editor-block" key={section.id} open={section.type === 'hero' && index === 0}>
          <summary>
            <div><strong>{sectionLabels[section.type]}</strong><span>{section.enabled ? 'Ativo' : 'Inativo'} · {section.variant === 'horizontal' ? 'Horizontal' : section.variant === 'compact' ? 'Compacto' : 'Grade'}</span></div>
            <span className={section.enabled ? 'is-active' : ''}>{section.enabled ? 'Ativo' : 'Inativo'}</span><b>Editar</b>
          </summary>
          <div className="site-editor-block__body">
            {section.type === 'hero' ? <>
              <FieldGroup title="Conteúdo"><label>Título<input maxLength={100} value={home.heroTitle} onChange={(event) => updateHome({ ...home, heroTitle: event.target.value })} /></label><label>Texto<textarea maxLength={220} value={home.heroText} onChange={(event) => updateHome({ ...home, heroText: event.target.value })} /></label></FieldGroup>
              <FieldGroup title="Aparência" description="Somente combinações testadas estão disponíveis."><label>Alinhamento<select value={home.heroAlignment} onChange={(event) => updateHome({ ...home, heroAlignment: event.target.value as HomeSiteConfig['heroAlignment'] })}><option value="left">À esquerda</option><option value="center">Centralizado</option></select></label><label>Posição da foto<select value={home.heroPortraitPosition} onChange={(event) => updateHome({ ...home, heroPortraitPosition: event.target.value as HomeSiteConfig['heroPortraitPosition'] })}><option value="right">À direita</option><option value="center">Central, com recorte seguro</option></select></label><label>Overlay<select value={home.heroOverlay} onChange={(event) => updateHome({ ...home, heroOverlay: event.target.value as HomeSiteConfig['heroOverlay'] })}><option value="soft">Suave</option><option value="strong">Forte</option></select></label></FieldGroup>
              <FieldGroup title="Ações"><label>CTA principal<input maxLength={40} value={home.heroCtaLabel} onChange={(event) => updateHome({ ...home, heroCtaLabel: event.target.value })} /></label><label>CTA secundário opcional<input maxLength={40} value={home.heroSecondaryCtaLabel} onChange={(event) => updateHome({ ...home, heroSecondaryCtaLabel: event.target.value })} /></label><label>Destino secundário<input value={home.heroSecondaryCtaUrl} onChange={(event) => updateHome({ ...home, heroSecondaryCtaUrl: event.target.value })} /></label></FieldGroup>
            </> : <FieldGroup title="Configuração do bloco" description="A estrutura e a responsividade permanecem protegidas.">
              <label className="site-editor-check"><input type="checkbox" checked={section.enabled} disabled={section.type === 'contact'} onChange={(event) => updateSection(section.id, { enabled: event.target.checked })} />Exibir este bloco</label>
              {section.type === 'promo_banner' ? <label>Banner<select value={section.bannerId ?? ''} onChange={(event) => updateSection(section.id, { bannerId: event.target.value })}><option value="">Selecione um banner</option>{banners.map((banner) => <option key={banner.id} value={banner.id}>{banner.internalTitle}</option>)}</select></label> : <label>Título<input maxLength={80} value={section.title ?? ''} onChange={(event) => updateSection(section.id, { title: event.target.value })} /></label>}
              <label>Variante<select value={section.variant ?? 'grid'} onChange={(event) => updateSection(section.id, { variant: event.target.value as SiteSectionConfig['variant'] })}><option value="grid">Grade</option><option value="horizontal">Horizontal no mobile</option><option value="compact">Compacto</option></select></label>
            </FieldGroup>}
            <div className="site-editor-block__order"><button type="button" disabled={index === 0} onClick={() => moveSection(index, -1)}>↑ Subir</button><button type="button" disabled={index === home.sections.length - 1} onClick={() => moveSection(index, 1)}>↓ Descer</button>{section.type !== 'hero' && section.type !== 'contact' && <button className="is-danger" type="button" onClick={() => updateHome({ ...home, sections: home.sections.filter((item) => item.id !== section.id) })}>Remover bloco</button>}</div>
          </div>
        </details>)}
      </div>
      <div className="site-editor-add"><button type="button" onClick={() => addSection('promo_banner')}>+ Adicionar banner</button><button type="button" onClick={() => addSection('featured_brands')}>+ Adicionar marcas</button></div>
      <button className="site-editor-restore" type="button" onClick={() => restoreDefault('home')}>Restaurar layout padrão</button>
      <EditorActions page="home" state={homeState} busy={busy} onSave={() => void saveDraft('home')} onPublish={() => void confirmPublish('home')} />
    </section>}

    {tab === 'catalog' && <section className="site-editor-workspace" aria-labelledby="site-editor-catalog-title">
      <header><div><p className="eyebrow">Página pública</p><h2 id="site-editor-catalog-title">Catálogo</h2><span>Busca, filtros, paginação e sacola continuam protegidos.</span></div></header>
      <div className="site-editor-blocks">
        <details className="site-editor-block" open><summary><div><strong>Conteúdo</strong><span>Título e apresentação da página</span></div><b>Editar</b></summary><div className="site-editor-block__body"><FieldGroup title="Textos"><label>Título<input maxLength={100} value={catalog.title} onChange={(event) => updateCatalog({ ...catalog, title: event.target.value })} /></label><label>Subtítulo<textarea maxLength={220} value={catalog.subtitle} onChange={(event) => updateCatalog({ ...catalog, subtitle: event.target.value })} /></label></FieldGroup></div></details>
        <details className="site-editor-block"><summary><div><strong>Banner superior</strong><span>{catalog.bannerEnabled ? 'Visível' : 'Oculto'}</span></div><span className={catalog.bannerEnabled ? 'is-active' : ''}>{catalog.bannerEnabled ? 'Ativo' : 'Inativo'}</span><b>Editar</b></summary><div className="site-editor-block__body"><FieldGroup title="Banner" description="O banner aparece acima da busca."><label className="site-editor-check"><input type="checkbox" checked={catalog.bannerEnabled} onChange={(event) => updateCatalog({ ...catalog, bannerEnabled: event.target.checked })} />Exibir banner</label><label>Banner<select value={catalog.bannerId ?? ''} onChange={(event) => updateCatalog({ ...catalog, bannerId: event.target.value || null })}><option value="">Selecione</option>{banners.map((banner) => <option key={banner.id} value={banner.id}>{banner.internalTitle}</option>)}</select></label></FieldGroup></div></details>
        <details className="site-editor-block"><summary><div><strong>Promoção</strong><span>Aviso editorial opcional</span></div><span className={catalog.noticeEnabled ? 'is-active' : ''}>{catalog.noticeEnabled ? 'Ativo' : 'Inativo'}</span><b>Editar</b></summary><div className="site-editor-block__body"><FieldGroup title="Aviso promocional"><label className="site-editor-check"><input type="checkbox" checked={catalog.noticeEnabled} onChange={(event) => updateCatalog({ ...catalog, noticeEnabled: event.target.checked })} />Exibir aviso</label><label>Texto<input maxLength={160} value={catalog.noticeText} onChange={(event) => updateCatalog({ ...catalog, noticeText: event.target.value })} /></label></FieldGroup></div></details>
        <details className="site-editor-block"><summary><div><strong>Densidade dos produtos</strong><span>Atual: {catalog.density === 'compact' ? 'Compacta' : catalog.density === 'visual' ? 'Destaque visual' : 'Confortável'}</span></div><b>Editar</b></summary><div className="site-editor-block__body"><FieldGroup title="Espaçamento" description="A densidade controla o espaçamento dos cards, sem alterar busca ou filtros."><label>Apresentação<select value={catalog.density} onChange={(event) => updateCatalog({ ...catalog, density: event.target.value as CatalogSiteConfig['density'] })}><option value="compact">Compacta</option><option value="comfortable">Confortável</option><option value="visual">Destaque visual</option></select></label></FieldGroup></div></details>
      </div>
      <button className="site-editor-restore" type="button" onClick={() => restoreDefault('catalog')}>Restaurar layout padrão</button>
      <EditorActions page="catalog" state={catalogState} busy={busy} onSave={() => void saveDraft('catalog')} onPublish={() => void confirmPublish('catalog')} />
    </section>}

    {tab === 'banners' && <section className="site-editor-workspace" aria-labelledby="site-editor-banners-title">
      <header><div><p className="eyebrow">Biblioteca visual</p><h2 id="site-editor-banners-title">Banners</h2><span>Crie a peça e depois escolha onde ela será exibida.</span></div></header>
      <aside className="site-editor-upload-guide"><strong>Imagens recomendadas</strong><span>Desktop 1440×480 · Mobile 800×600 · até 5 MB · JPG, PNG ou WebP</span></aside>
      <form className="site-editor-banner-form" onSubmit={(event) => void handleBannerSubmit(event)}>
        <FieldGroup title="1. Imagens" description="A imagem mobile é opcional; sem ela, o desktop recebe um recorte seguro."><label>Imagem desktop<input required accept="image/jpeg,image/png,image/webp" type="file" onChange={(event) => setDesktopFile(event.target.files?.[0] ?? null)} /></label><label>Imagem mobile opcional<input accept="image/jpeg,image/png,image/webp" type="file" onChange={(event) => setMobileFile(event.target.files?.[0] ?? null)} /></label>{bannerPreviewUrl && <figure className="site-editor-banner-preview"><img src={bannerPreviewUrl} alt="Prévia local do banner" /><figcaption>Prévia antes de salvar</figcaption></figure>}</FieldGroup>
        <FieldGroup title="2. Conteúdo"><label>Título interno<input required minLength={2} maxLength={120} value={bannerForm.internalTitle} onChange={(event) => setBannerForm({ ...bannerForm, internalTitle: event.target.value })} /></label><label>Texto alternativo<input required maxLength={160} value={bannerForm.altText} onChange={(event) => setBannerForm({ ...bannerForm, altText: event.target.value })} /></label><label>Headline<input maxLength={100} value={bannerForm.headline} onChange={(event) => setBannerForm({ ...bannerForm, headline: event.target.value })} /></label><label>Texto<textarea maxLength={220} value={bannerForm.body} onChange={(event) => setBannerForm({ ...bannerForm, body: event.target.value })} /></label></FieldGroup>
        <FieldGroup title="3. Destino"><label>Texto do CTA<input maxLength={40} value={bannerForm.ctaLabel} onChange={(event) => setBannerForm({ ...bannerForm, ctaLabel: event.target.value })} /></label><label>Rota interna<input placeholder="/catalogo" value={bannerForm.ctaUrl} onChange={(event) => setBannerForm({ ...bannerForm, ctaUrl: event.target.value })} /></label></FieldGroup>
        <FieldGroup title="4. Agendamento"><label>Início opcional<input type="datetime-local" value={bannerForm.startsAt} onChange={(event) => setBannerForm({ ...bannerForm, startsAt: event.target.value })} /></label><label>Fim opcional<input type="datetime-local" value={bannerForm.endsAt} onChange={(event) => setBannerForm({ ...bannerForm, endsAt: event.target.value })} /></label><label>Prioridade<input type="number" min="0" max="100" value={bannerForm.priority} onChange={(event) => setBannerForm({ ...bannerForm, priority: Number(event.target.value) })} /></label><label className="site-editor-check"><input type="checkbox" checked={bannerForm.active} onChange={(event) => setBannerForm({ ...bannerForm, active: event.target.checked })} />Criar como ativo</label></FieldGroup>
        <button className="button button--primary site-editor-banner-submit" type="submit" disabled={busy}>{busy ? 'Salvando…' : 'Criar banner'}</button>
      </form>
      <div className="site-editor-banner-list">{banners.length ? banners.map((banner) => <article key={banner.id}><img src={banner.desktopUrl} alt="" /><div><strong>{banner.internalTitle}</strong><span>{banner.active ? 'Ativo' : 'Inativo'} · prioridade {banner.priority}</span></div><div><button type="button" disabled={busy} onClick={() => void run(() => setSiteBannerActive(banner.id, !banner.active), 'Banner atualizado.')}>{banner.active ? 'Desativar' : 'Ativar'}</button><button type="button" disabled={busy} onClick={() => window.confirm('Remover este banner e seus arquivos?') && void run(() => deleteSiteBanner(banner.id), 'Banner removido.')}>Remover</button></div></article>) : <div className="site-editor-empty"><strong>Nenhum banner criado</strong><span>Use o formulário acima para adicionar a primeira peça.</span></div>}</div>
    </section>}

    {tab === 'history' && <section className="site-editor-workspace" aria-labelledby="site-editor-history-title">
      <header><div><p className="eyebrow">Segurança editorial</p><h2 id="site-editor-history-title">Histórico</h2><span>Restaure uma publicação anterior sem apagar a versão atual.</span></div></header>
      <div className="site-editor-history">{versions.length ? versions.map((version) => <article key={version.id}><div><strong>{version.page === 'home' ? 'Home' : 'Catálogo'}</strong><time dateTime={version.createdAt}>{new Date(version.createdAt).toLocaleString('pt-BR')}</time><p>{version.summary}</p><small>Publicado por admin {version.createdBy?.slice(0, 8) ?? 'não disponível'}</small></div><button type="button" disabled={busy} onClick={() => window.confirm('Restaurar esta versão publicada?') && void run(() => restoreSiteVersion(version.id), 'Versão restaurada.')}>Restaurar</button></article>) : <div className="site-editor-empty"><strong>Ainda não há versões anteriores.</strong><span>Depois da primeira publicação, você poderá restaurar versões daqui.</span></div>}</div>
    </section>}
  </AdminShell>
}
