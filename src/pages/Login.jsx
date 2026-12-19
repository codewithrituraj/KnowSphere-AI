import { AlertCircle, BrainCircuit, Loader2 } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function Login() {
  const { user, loading, actionLoading, error, signInWithGoogle } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
      </div>
    )
  }

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8 shadow-2xl">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
          <BrainCircuit className="h-6 w-6" />
        </div>

        <h1 className="text-center text-2xl font-semibold tracking-tight">
          Welcome to KnowSphere AI
        </h1>
        <p className="mt-2 text-center text-sm text-slate-400">
          Sign in to access your personal knowledge base and smart search assistant.
        </p>

        {error && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={signInWithGoogle}
          disabled={actionLoading}
          className="mt-6 w-full flex items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow hover:bg-slate-100 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          {actionLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-slate-700" />
          ) : (
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.23 1.16-3.25 0-6-2.2-6.98-5.15H1.01v3.14C3.05 21.2 7.24 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.02 14c-.25-.72-.39-1.49-.39-2.28s.14-1.56.39-2.28V6.3H1.01A11.97 11.97 0 0 0 0 11.72c0 1.94.46 3.77 1.01 5.42L5.02 14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.24 0 3.05 2.8 1.01 6.86l4.01 3.14c.98-2.95 3.73-5.25 6.98-5.25Z"
              />
            </svg>
          )}
          <span>{actionLoading ? 'Redirecting to Google…' : 'Continue with Google'}</span>
        </button>
      </div>
    </main>
  )
}
