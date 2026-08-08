import { createContext, useContext } from 'react'

export interface PwaExperienceContextValue {
  isAdmin: boolean
  isInstalled: boolean
  isInstallPromptAvailable: boolean
  openInstallDialog: () => void
}

export const PwaExperienceContext = createContext<PwaExperienceContextValue | null>(null)

export function usePwaExperience() {
  const context = useContext(PwaExperienceContext)
  if (!context) throw new Error('usePwaExperience deve ser usado dentro de PwaExperienceProvider')
  return context
}
