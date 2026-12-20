import type { ComponentProps } from "react"

import { Pagination } from "@/components/molecules/Pagination"
import { cn } from "@/lib/utils"

export function PaymentListPagination({
  className,
  ...props
}: Omit<ComponentProps<typeof Pagination>, "isCompact" | "shouldShowSinglePage"> & {
  className?: string
}) {
  if (props.pageCount <= 1) return null

  return (
    <div
      className={cn(
        "md:border-t md:px-6 md:py-4 md:[&>nav]:grid md:[&>nav]:grid-cols-[1fr_auto_1fr] md:[&>nav]:items-center",
        className,
      )}
    >
      <Pagination
        {...props}
        isCompact
      />
    </div>
  )
}
