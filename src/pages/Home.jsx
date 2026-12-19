import { BrainCircuit } from 'lucide-react'

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-lg w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
          <BrainCircuit className="h-6 w-6" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">KnowSphere AI</h1>
        <p className="mt-2 text-sm text-slate-400">
          AI-Based Personal Knowledge Management and Smart Search Assistant.
        </p>
        <p className="mt-6 inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          Starter scaffold ready
        </p>
      </div>
    </main>
  )
}
