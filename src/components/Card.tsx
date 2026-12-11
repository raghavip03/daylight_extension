import { useId, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface CardProps {
  title: string
  icon: LucideIcon
  /** Optional element shown on the right of the card heading. */
  aside?: ReactNode
  className?: string
  children: ReactNode
}

export default function Card({ title, icon: Icon, aside, className = '', children }: CardProps) {
  const headingId = useId()

  return (
    <section
      aria-labelledby={headingId}
      className={`flex h-full flex-col rounded-card border border-line bg-surface p-6 shadow-[0_1px_2px_rgba(46,42,38,0.04)] ${className}`}
    >
      <header className="mb-5 flex items-center justify-between gap-3">
        <h2 id={headingId} className="flex items-center gap-2.5 text-sm font-medium tracking-wide text-ink-muted">
          <Icon aria-hidden="true" className="size-4 text-sage" strokeWidth={1.75} />
          {title}
        </h2>
        {aside}
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </section>
  )
}
