import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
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

const adminAccessRequests = new Map<string, Promise<boolean>>()

function getAdminAccess(session: Session): Promise<boolean> {
  const cacheKey = `${session.user.id}:${session.access_token}`
  const pendingRequest = adminAccessRequests.get(cacheKey)

  if (pendingRequest) return pendingRequest

  const request = (async () => {
    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', session.user.id)
      .maybeSingle()

    if (error) throw error
    return Boolean(data)
  })()
    .catch((error) => {
      adminAccessRequests.delete(cacheKey)
      throw error
    })

  adminAccessRequests.set(cacheKey, request)
  return request
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const checkedAccessToken = useRef<string | null>(null)

  const checkAdminAccess = useCallback(
    async (currentSession: Session | null) => {
      if (!currentSession?.user) {
        setIsAdmin(false)
        setIsLoading(false)
        return
      }

      try {
        setIsAdmin(await getAdminAccess(currentSession))
      } catch (error) {
        console.error('Erro ao verificar acesso administrativo:', error)
        setIsAdmin(false)
      } finally {
        setIsLoading(false)
      }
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
      checkedAccessToken.current = initialSession?.access_token ?? null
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

      const nextAccessToken = nextSession?.access_token ?? null
      if (checkedAccessToken.current === nextAccessToken) {
        return
      }

      checkedAccessToken.current = nextAccessToken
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
