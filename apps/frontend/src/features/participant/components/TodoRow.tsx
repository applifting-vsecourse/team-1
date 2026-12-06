import type { ReactNode } from "react"

import { RowText } from "@/components/molecules/RowText"

/** One thing left to do: what and for which term, with its action at the right (under it on a phone). */
export function TodoRow({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 border-b px-4 py-3 last:border-b-0 sm:min-h-14 sm:flex-row sm:items-center sm:gap-4 sm:py-2">
      <span className="min-w-0 flex-1">
        <RowText
          title={title}
          description={description}
        />
      </span>
      {action}
    </div>
  )
}
