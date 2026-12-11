import { useMemo } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'

interface TexProps {
  /** LaTeX source. Only pass trusted, bundled content (e.g. curriculum.json). */
  children: string
  display?: boolean
  className?: string
}

/**
 * Renders LaTeX with KaTeX. KaTeX's output includes MathML, so screen readers
 * read the math rather than the visual HTML. Invalid LaTeX renders as red
 * source text instead of throwing, so one bad lesson can't break the page.
 */
export default function Tex({ children, display = false, className }: TexProps) {
  const html = useMemo(
    () => katex.renderToString(children, { displayMode: display, throwOnError: false }),
    [children, display],
  )
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
}
