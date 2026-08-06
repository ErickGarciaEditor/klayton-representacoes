import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

export interface AuthContextValue {
  session: Session | null
  user: User | null
  isAdmin: boolean
  isLoading: boolean
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ errorMessage: string | null }>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
