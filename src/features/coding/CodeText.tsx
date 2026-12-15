import { Fragment } from 'react'

/** Plain text where `backticked` spans are shown as inline code. Never renders HTML. */
export default function CodeText({ children }: { children: string }) {
  const parts = children.split('`')
  return (
    <>
      {parts.map((part, index) =>
        // Odd parts sit between backticks. An unmatched backtick leaves the rest as text.
        index % 2 === 1 && index < parts.length - 1 ? (
          <code key={index} className="rounded bg-cream px-1 py-0.5 font-mono text-[0.9em] text-ink">
            {part}
          </code>
        ) : (
          <Fragment key={index}>{index % 2 === 1 ? `\`${part}` : part}</Fragment>
        ),
      )}
    </>
  )
}
