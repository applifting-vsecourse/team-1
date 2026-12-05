import { Button } from "@/components/ui/button"

export type AnchorLink = { id: string; label: string }

/**
 * „Na této stránce“: the sections of a long page as outline buttons in one row (it scrolls
 * sideways on a phone and never wraps, like a view segment). Each is a 44 px target.
 */
export function AnchorNav({ title, links }: { title: string; links: AnchorLink[] }) {
  return (
    <nav
      aria-label={title}
      className="flex flex-col gap-2"
    >
      <span className="text-sm font-semibold text-muted-foreground">{title}</span>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {links.map(({ id, label }) => (
          <Button
            key={id}
            asChild
            variant="outline"
            size="lg"
            className="rounded-full"
          >
            <a href={`#${id}`}>{label}</a>
          </Button>
        ))}
      </div>
    </nav>
  )
}
