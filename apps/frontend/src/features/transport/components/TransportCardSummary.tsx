import { MapPin } from "lucide-react"

import { DateTile } from "@/components/atoms/DateTile"
import { formatDate, formatTime } from "@/lib/date"

import type { TransportSummary } from "@/features/transport/api/transport"

export function TransportCardSummary({
  name,
  departureAt,
  departurePlace,
}: Pick<TransportSummary, "name" | "departureAt" | "departurePlace">) {
  return (
    <div
      data-transport-summary
      className="relative z-10 col-start-1 row-start-1 flex min-w-0 cursor-pointer items-start gap-3 lg:gap-4"
    >
      {departureAt ? (
        <DateTile date={departureAt} />
      ) : (
        <span
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-md border border-dashed bg-action-subtle text-muted-foreground"
        >
          —
        </span>
      )}
      <div className="min-w-0">
        <h2 className="text-lg/6.5 font-semibold wrap-anywhere">{name}</h2>
        <div className="mt-1 flex flex-col gap-1 empty:hidden lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-3">
          {departureAt ? (
            <time
              dateTime={departureAt}
              className="font-semibold tabular-nums"
            >
              <span className="sr-only">{formatDate(departureAt)} </span>
              {formatTime(departureAt)}
            </time>
          ) : null}
          {departurePlace ? (
            <span className="flex min-w-0 items-start gap-2 text-sm/5 font-medium wrap-anywhere">
              <MapPin
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground"
              />
              {departurePlace}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  )
}
