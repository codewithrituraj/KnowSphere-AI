function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export default function HighlightedSnippet({ text, query }) {
  if (!text) return null
  const terms = Array.from(
    new Set(
      (query || '')
        .trim()
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2),
    ),
  )

  if (terms.length === 0) {
    return <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">{text}</p>
  }

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi')
  const parts = text.split(pattern)

  return (
    <p className="text-sm text-slate-300 leading-relaxed line-clamp-3">
      {parts.map((part, index) => {
        const isMatch = terms.some(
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
