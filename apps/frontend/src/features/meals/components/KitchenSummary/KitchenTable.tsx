import type { ReactNode } from "react"

import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** A small table inside a section: the header row names the columns, the cells wrap on a phone. */
export function KitchenTable({
  head,
  isLastRight = false,
  children,
}: {
  head: string[]
  /** The last column holds numbers, aligned right. */
  isLastRight?: boolean
  children: ReactNode
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {head.map((label, index) => (
            <TableHead
              key={label}
              className={cn(
                isLastRight && "md:h-14 md:px-4",
                isLastRight && index === head.length - 1 && "text-right",
              )}
            >
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  )
}
