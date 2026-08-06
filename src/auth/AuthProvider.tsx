import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import {
  AuthContext,
  type AuthContextValue,
} from './AuthContext'

interface AuthProviderProps {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)

  const checkAdminAccess = useCallback(
    async (currentSession: Session | null) => {
      if (!currentSession?.user) {
        setIsAdmin(false)
        setIsLoading(false)
        return
      }

      const { data, error } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', currentSession.user.id)
        .maybeSingle()

      if (error) {
        console.error('Erro ao verificar acesso administrativo:', error)
        setIsAdmin(false)
        setIsLoading(false)
        return
      }

      setIsAdmin(Boolean(data))
      setIsLoading(false)
    },
    [],
  )

  useEffect(() => {
    let isCurrent = true

    async function loadInitialSession() {
      const {
        data: { session: initialSession },
      } = await supabase.auth.getSession()

      if (!isCurrent) {
        return
      }

      setSession(initialSession)
      await checkAdminAccess(initialSession)
    }

    void loadInitialSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isCurrent) {
        return
      }

      setSession(nextSession)
      setIsLoading(true)
      void checkAdminAccess(nextSession)
    })

    return () => {
      isCurrent = false
      subscription.unsubscribe()
    }
  }, [checkAdminAccess])

  const signIn = useCallback(
    async (email: string, password: string) => {
      setIsLoading(true)

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        setIsLoading(false)

        return {
          errorMessage:
            'Não foi possível entrar. Confira o e-mail e a senha.',
        }
      }

      return { errorMessage: null }
    },
    [],
  )

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAdmin,
      isLoading,
      signIn,
      signOut,
    }),
    [session, isAdmin, isLoading, signIn, signOut],
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
