import type { ReactNode } from "react"

// Importers outside this folder still take the item from here.
export { DialogSummaryItem } from "@/components/molecules/DialogSummaryItem"

export function DialogSummary({ children }: { children: ReactNode }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{children}</dl>
}
