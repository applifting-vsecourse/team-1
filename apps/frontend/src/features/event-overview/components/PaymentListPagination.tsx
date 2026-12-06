import type { ComponentProps } from "react"

import { Pagination } from "@/components/molecules/Pagination"

export function PaymentListPagination(
  props: Omit<ComponentProps<typeof Pagination>, "isCompact" | "shouldShowSinglePage">,
) {
  if (props.pageCount <= 1) return null

  return (
    <div className="md:border-t md:px-6 md:py-4 md:[&>nav]:grid md:[&>nav]:grid-cols-[1fr_auto_1fr] md:[&>nav]:items-center">
      <Pagination
        {...props}
        isCompact
      />
    </div>
  )
}
