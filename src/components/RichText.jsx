/**
 * Renders the small piece of Markdown formatting returned by the assistant
 * without allowing arbitrary HTML into the page.
 */
export default function RichText({ children, as: Component = 'span', className = '' }) {
  const text = children == null ? '' : String(children)
  const parts = text.split(/(\*\*[^*\n]+?\*\*)/g)

  return (
    <Component className={className}>
      {parts.map((part, index) => {
        const isBold = part.startsWith('**') && part.endsWith('**')
        return isBold ? (
          <strong key={`${index}-${part}`} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={`${index}-${part}`}>{part}</span>
        )
      })}
    </Component>
  )
}
