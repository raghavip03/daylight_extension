interface CodeBlockProps {
  code: string
  /** Label for screen readers, e.g. "Python code". */
  label?: string
  /** For fill exercises: show the ____ blank highlighted, or filled with this text. */
  fill?: string
}

/** A read-only Python snippet. The ____ blank is highlighted (or filled in). */
export default function CodeBlock({ code, label = 'Python code', fill }: CodeBlockProps) {
  const [before, after] = code.split('____')
  return (
    <pre
      aria-label={label}
      className="overflow-x-auto rounded-field border border-line bg-cream/60 px-4 py-3 font-mono text-[0.85rem] leading-relaxed text-ink"
    >
      <code>
        {after === undefined ? (
          code
        ) : (
          <>
            {before}
            {fill === undefined ? (
              <span className="rounded border border-dashed border-sage px-1.5 text-sage-deep" aria-label="blank">
                ____
              </span>
            ) : (
              <mark className="rounded bg-sage-soft px-0.5 text-sage-deep">{fill}</mark>
            )}
            {after}
          </>
        )}
      </code>
    </pre>
  )
}
