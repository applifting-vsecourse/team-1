export type AnchorLink = { id: string; label: string }

/** „Na této stránce“: the sections of a long page as links, each a 44 px target. */
export function AnchorNav({ title, links }: { title: string; links: AnchorLink[] }) {
  return (
    <nav
      aria-label={title}
      className="flex flex-wrap gap-x-4 text-sm lg:gap-x-6"
    >
      <span className="flex min-h-control items-center font-semibold">{title}</span>
      {links.map(({ id, label }) => (
        <a
          key={id}
          href={`#${id}`}
          className="flex min-h-control items-center text-link underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {label}
        </a>
      ))}
    </nav>
  )
}
