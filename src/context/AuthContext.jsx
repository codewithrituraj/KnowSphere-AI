import { useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [actionLoading, setActionLoading] = useState(false)
  const [error, setError] = useState(
    isSupabaseConfigured
      ? null
      : 'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are missing.',
  )

  useEffect(() => {
    if (!supabase) return

    let active = true

    supabase.auth
      .getSession()
      .then(({ data, error: sessionError }) => {
        if (!active) return
        if (sessionError) {
          setError(sessionError.message)
        } else {
          setSession(data.session)
          setUser(data.session?.user ?? null)
        }
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'Failed to restore authentication session.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function signInWithGoogle() {
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }
    setError(null)
    setActionLoading(true)
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      })
      if (oauthError) {
        setError(oauthError.message)
        setActionLoading(false)
      }
    } catch (err) {
      setError(err.message || 'Failed to sign in with Google.')
      setActionLoading(false)
    }
  }

  async function signOut() {
    if (!supabase) return
    setError(null)
    setActionLoading(true)
    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) {
        setError(signOutError.message)
      }
    } catch (err) {
      setError(err.message || 'Failed to sign out.')
    } finally {
      setActionLoading(false)
    }
  }

  function clearError() {
    setError(null)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        actionLoading,
        error,
        signInWithGoogle,
        signOut,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
