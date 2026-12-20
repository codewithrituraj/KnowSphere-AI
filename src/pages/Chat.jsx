import {
  AlertCircle,
  BrainCircuit,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  User,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import DocumentDetailModal from '../components/DocumentDetailModal'
import { useChat } from '../hooks/useChat'
import { useDocuments } from '../hooks/useDocuments'
import { useToast } from '../hooks/useToast'
import { DOC_TYPE_META } from '../lib/documentMeta'
import { supabase } from '../lib/supabase'

export default function Chat() {
  const {
    messages,
    loadingHistory,
    sending,
    clearing,
    error,
    sendMessage,
    newChat,
  } = useChat()
  const { deleteDocument, deletingId, getPdfUrl, ingestDocument } = useDocuments({
    autoFetch: false,
  })
  const toast = useToast()

  const [input, setInput] = useState('')
  const [selectedDoc, setSelectedDoc] = useState(null)
  const [loadingSourceId, setLoadingSourceId] = useState(null)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  async function handleSend(e) {
    e?.preventDefault()
    if (!input.trim() || sending) return
    const text = input
    setInput('')
    const ok = await sendMessage(text)
    if (!ok) {
      setInput(text)
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  async function handleOpenSource(source) {
    if (!supabase || !source?.id) return
    setLoadingSourceId(source.id)
    try {
      const { data, error: fetchError } = await supabase
        .from('documents')
        .select('*')
        .eq('id', source.id)
        .maybeSingle()

      if (fetchError) throw fetchError
      if (!data) {
        toast.info('This document is no longer in your library.')
        return
      }
      setSelectedDoc(data)
    } catch (err) {
      toast.error(err.message || 'Failed to open source document.')
    } finally {
      setLoadingSourceId(null)
    }
  }

  return (
    <section className="flex flex-col h-[calc(100vh-8rem)] md:h-[calc(100vh-4rem)] max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">AI Chat</h1>
            <p className="text-sm text-slate-400">
              Ask questions grounded strictly in your saved knowledge.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={newChat}
          disabled={messages.length === 0 || sending || clearing}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {clearing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          <span>New chat</span>
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
        {loadingHistory ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
            <p className="text-sm text-slate-400">Loading chat history…</p>
          </div>
        ) : messages.length === 0 && !sending ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4 gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-slate-200">
              Ask your knowledge base anything
            </h2>
            <p className="text-sm text-slate-400 max-w-md">
              KnowSphere AI retrieves relevant passages from your notes, links, and PDFs
              and answers only from what you&apos;ve saved.
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === 'user'
              const sources = Array.isArray(msg.sources) ? msg.sources : []

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 mt-0.5">
                      <BrainCircuit className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[75%] space-y-2.5 ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-indigo-500 text-white rounded-tr-sm'
                          : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-tl-sm'
                      }`}
                    >
                      {msg.content}
                    </div>

                    {!isUser && sources.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-slate-500 mr-1">Sources:</span>
                        {sources.map((src) => {
                          const meta = DOC_TYPE_META[src.type] || DOC_TYPE_META.note
                          const Icon = meta.icon
                          const isLoadingSrc = loadingSourceId === src.id

                          return (
                            <button
                              key={src.id}
                              type="button"
                              onClick={() => handleOpenSource(src)}
                              disabled={isLoadingSrc}
                              className="inline-flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/90 px-2.5 py-1 text-xs text-slate-300 hover:border-indigo-500/40 hover:text-indigo-300 disabled:opacity-60 transition-colors"
                            >
                              {isLoadingSrc ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Icon className="h-3 w-3 text-indigo-400" />
                              )}
                              <span className="max-w-[180px] truncate">{src.title}</span>
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  {isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300 mt-0.5">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              )
            })}

            {sending && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 mt-0.5">
                  <BrainCircuit className="h-4 w-4" />
                </div>
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-slate-800 bg-slate-900 px-4 py-3 text-sm text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  <span>Searching your knowledge &amp; thinking…</span>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200 shrink-0">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="pt-3 border-t border-slate-800/80 flex items-end gap-3 shrink-0"
      >
        <textarea
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask a question about your saved notes, links, or PDFs…"
          aria-label="Chat message"
          disabled={sending}
          className="flex-1 rounded-xl border border-slate-800 bg-slate-900/90 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none resize-none max-h-36 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="inline-flex h-[46px] items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60 disabled:cursor-not-allowed transition-colors shrink-0"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>

      {selectedDoc && (
        <DocumentDetailModal
          document={selectedDoc}
          deleting={deletingId === selectedDoc.id}
          onClose={() => setSelectedDoc(null)}
          onDelete={deleteDocument}
          onGetPdfUrl={getPdfUrl}
          onRetryIngest={async (doc) => {
            const updated = await ingestDocument(doc)
            if (updated) setSelectedDoc(updated)
          }}
          onDocumentUpdated={setSelectedDoc}
          onSelectDocument={setSelectedDoc}
        />
      )}
    </section>
  )
}
