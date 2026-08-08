import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router'
import {
  PwaExperienceContext,
  type PwaExperienceContextValue,
} from './PwaExperienceContext'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Platform = 'ios' | 'android' | 'safari-macos' | 'chromium-desktop' | 'desktop'

interface DeferredPrompt {
  event: BeforeInstallPromptEvent
  isAdmin: boolean
}

declare global {
  interface Navigator {
    standalone?: boolean
    userAgentData?: {
      mobile?: boolean
      platform?: string
    }
  }

  interface Window {
    __applyKlaytonPwaContext?: (isAdmin: boolean) => void
  }
}

function detectPlatform(): Platform {
  const userAgent = navigator.userAgent
  const platform = navigator.userAgentData?.platform ?? navigator.platform
  const isTouchMac = platform === 'MacIntel' && navigator.maxTouchPoints > 1

  if (/iPad|iPhone|iPod/i.test(userAgent) || isTouchMac) return 'ios'
  if (/Android/i.test(userAgent)) return 'android'

  const isSafari = /Safari/i.test(userAgent) && !/Chrome|Chromium|CriOS|Edg/i.test(userAgent)
  if (isSafari && /Mac/i.test(platform)) return 'safari-macos'
  if (/Chrome|Chromium|Edg/i.test(userAgent)) return 'chromium-desktop'

  return 'desktop'
}

function getStandaloneState() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true
}

function PlatformInstructions({ platform }: { platform: Platform }) {
  if (platform === 'ios') {
    return (
      <ol className="pwa-install__steps">
        <li><strong>1</strong><span>Toque em <b>Compartilhar</b> no Safari.</span></li>
        <li><strong>2</strong><span>Toque em <b>Adicionar à Tela de Início</b>.</span></li>
        <li><strong>3</strong><span>Mantenha <b>Abrir como app web</b> ativado, quando essa opção aparecer.</span></li>
        <li><strong>4</strong><span>Toque em <b>Adicionar</b>.</span></li>
      </ol>
    )
  }

  if (platform === 'android') {
    return <p>Abra o menu do navegador e toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</p>
  }

  if (platform === 'safari-macos') {
    return <p>No Safari compatível, abra o menu <b>Arquivo</b> e escolha <b>Adicionar ao Dock</b>. Se essa opção não aparecer, a instalação não está disponível nessa versão.</p>
  }

  if (platform === 'chromium-desktop') {
    return <p>No Chrome ou Edge, procure o ícone de instalação na barra de endereço ou abra o menu do navegador e escolha <b>Instalar Klayton</b>.</p>
  }

  return <p>Este navegador não ofereceu uma instalação automática. Você ainda pode usar e favoritar esta página normalmente.</p>
}

interface InstallDialogProps {
  isAdmin: boolean
  isInstalled: boolean
  isOpen: boolean
  platform: Platform
  promptAvailable: boolean
  promptStatus: string
  onClose: () => void
  onInstall: () => Promise<void>
}

function InstallDialog({
  isAdmin,
  isInstalled,
  isOpen,
  platform,
  promptAvailable,
  promptStatus,
  onClose,
  onInstall,
}: InstallDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen && !dialog.open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
      dialog.showModal()
      closeButtonRef.current?.focus()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  function handleClosed() {
    onClose()
    returnFocusRef.current?.focus()
  }

  return (
    <dialog
      className="pwa-install"
      ref={dialogRef}
      aria-labelledby="pwa-install-title"
      aria-describedby="pwa-install-description"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={handleClosed}
    >
      <div className="pwa-install__sheet">
        <header>
          <div className="pwa-install__identity" aria-hidden="true">K</div>
          <div>
            <span>{isAdmin ? 'Sistema administrativo' : 'Catálogo para clientes'}</span>
            <h2 id="pwa-install-title">{isAdmin ? 'Instalar Klayton Admin' : 'Instalar Klayton'}</h2>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Fechar instruções de instalação">×</button>
        </header>

        <div className="pwa-install__content">
          <p id="pwa-install-description" className="pwa-install__lead">
            {isAdmin
              ? 'Gerencie produtos, pedidos e o site em uma janela própria.'
              : 'Acesso rápido ao catálogo da Klayton Representações.'}
          </p>

          {isInstalled ? (
            <p className="pwa-install__installed" role="status">App instalado e aberto como aplicativo.</p>
          ) : (
            <>
              {promptAvailable && (
                <button className="pwa-install__primary" type="button" onClick={() => void onInstall()}>
                  Instalar agora
                </button>
              )}
              {!promptAvailable && <PlatformInstructions platform={platform} />}
              {promptStatus && <p className="pwa-install__status" role="status">{promptStatus}</p>}
            </>
          )}
        </div>
      </div>
    </dialog>
  )
}

export function PwaExperienceProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  const [deferredPrompt, setDeferredPrompt] = useState<DeferredPrompt | null>(null)
  const contextName = isAdmin ? 'admin' : 'public'
  const [installedContext, setInstalledContext] = useState<'admin' | 'public' | null>(() => (
    getStandaloneState() ? contextName : null
  ))
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [promptStatus, setPromptStatus] = useState('')
  const [platform] = useState(() => detectPlatform())
  const isInstalled = installedContext === contextName

  useEffect(() => {
    window.__applyKlaytonPwaContext?.(isAdmin)
  }, [isAdmin])

  useEffect(() => {
    const displayMode = window.matchMedia('(display-mode: standalone)')

    function handleDisplayModeChange() {
      setInstalledContext(getStandaloneState() ? contextName : null)
    }

    function handleInstallPrompt(event: Event) {
      const installEvent = event as BeforeInstallPromptEvent
      installEvent.preventDefault()
      setDeferredPrompt({ event: installEvent, isAdmin })
    }

    function handleInstalled() {
      setDeferredPrompt(null)
      setInstalledContext(contextName)
      setPromptStatus('App instalado com sucesso.')
    }

    displayMode.addEventListener('change', handleDisplayModeChange)
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)

    return () => {
      displayMode.removeEventListener('change', handleDisplayModeChange)
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [contextName, isAdmin])

  const promptAvailable = deferredPrompt?.isAdmin === isAdmin && !isInstalled

  async function promptInstall() {
    if (!deferredPrompt || deferredPrompt.isAdmin !== isAdmin) return

    try {
      setPromptStatus('Abrindo instalação…')
      await deferredPrompt.event.prompt()
      const choice = await deferredPrompt.event.userChoice
      setDeferredPrompt(null)
      setPromptStatus(choice.outcome === 'accepted'
        ? 'Instalação aceita. Aguarde a conclusão do navegador.'
        : 'Instalação cancelada.')
    } catch {
      setDeferredPrompt(null)
      setPromptStatus('O navegador não conseguiu abrir a instalação. Use o menu do navegador.')
    }
  }

  const value = useMemo<PwaExperienceContextValue>(() => ({
    isAdmin,
    isInstalled,
    isInstallPromptAvailable: promptAvailable,
    openInstallDialog: () => setIsDialogOpen(true),
  }), [isAdmin, isInstalled, promptAvailable])

  return (
    <PwaExperienceContext.Provider value={value}>
      {children}
      <InstallDialog
        isAdmin={isAdmin}
        isInstalled={isInstalled}
        isOpen={isDialogOpen}
        platform={platform}
        promptAvailable={promptAvailable}
        promptStatus={promptStatus}
        onClose={() => setIsDialogOpen(false)}
        onInstall={promptInstall}
      />
    </PwaExperienceContext.Provider>
  )
}
