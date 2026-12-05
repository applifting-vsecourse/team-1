import type { ReactNode } from "react"
import { Link, type LinkProps } from "@tanstack/react-router"
import { ChevronRight } from "lucide-react"

import { RowText } from "@/components/molecules/RowText"

type LinkRowProps = {
  title: ReactNode
  description?: ReactNode
  link: LinkProps
}

/** A row that leads to another page: the whole row is the link, a chevron points right. */
export function LinkRow({ title, description, link }: LinkRowProps) {
  return (
    <Link
      {...link}
      className="flex min-h-14 items-center gap-4 px-4 py-2 transition-colors hover:bg-action-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      <span className="min-w-0 flex-1">
        <RowText
          title={title}
          description={description}
        />
      </span>
      <ChevronRight
        aria-hidden
        className="size-5 shrink-0 text-muted-foreground"
      />
    </Link>
  )
}
