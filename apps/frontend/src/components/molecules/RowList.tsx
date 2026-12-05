import type { ReactNode } from "react"

import { Card } from "@/components/ui/card"

/** The rows of one section in one ink-edged card, split by grey hairlines (never a card per row). */
export function RowList({ children }: { children: ReactNode }) {
  return <Card className="gap-0 divide-y divide-border overflow-hidden p-0">{children}</Card>
}
