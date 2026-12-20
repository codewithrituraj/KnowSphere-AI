const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'how',
  'in',
  'is',
  'it',
  'of',
  'on',
  'or',
  'that',
  'the',
  'this',
  'to',
  'what',
  'with',
])

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export default function HighlightedSnippet({ text, query }) {
  if (!text) return null

  const normalizedQuery = (query || '').trim().replace(/\s+/g, ' ')
  const words = normalizedQuery
    .split(/[^a-zA-Z0-9_+#.-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t.toLowerCase()))

  const candidates = Array.from(
    new Set([
      ...(normalizedQuery.length >= 2 ? [normalizedQuery] : []),
      ...words,
    ]),
  ).sort((a, b) => b.length - a.length)

  if (candidates.length === 0) {
    return <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">{text}</p>
  }

  const pattern = new RegExp(
    `(\\b(?:${candidates.map(escapeRegExp).join('|')})\\b)`,
    'gi',
  )
  const parts = text.split(pattern)

  return (
    <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">
      {parts.map((part, index) => {
        const isMatch = candidates.some(
          (term) => term.toLowerCase() === part.toLowerCase(),
        )
        return isMatch ? (
          <mark
            key={`${index}-${part}`}
            className="rounded bg-indigo-500/30 px-1 py-0.5 text-indigo-200"
          >
            {part}
          </mark>
        ) : (
          <span key={`${index}-${part}`}>{part}</span>
        )
      })}
    </p>
  )
}
