import type { ReactNode } from "react"

type PageSectionProps = {
  /** The anchor the „Na této stránce“ links jump to. */
  id: string
  title: ReactNode
  /** Buttons at the right of the heading (under it on a phone). */
  actions?: ReactNode
  children: ReactNode
}

/** A titled section of a long page: a hairline above, an `h2` that names it and the anchor that reaches it. */
export function PageSection({ id, title, actions, children }: PageSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-6 flex-col gap-4 border-t border-border pt-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
        <h2
          id={`${id}-title`}
          className="text-xl font-semibold tracking-tight sm:flex-1"
        >
          {title}
        </h2>
        {actions}
      </div>
      {children}
    </section>
  )
}
