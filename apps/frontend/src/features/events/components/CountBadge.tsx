import { Badge } from "@/components/ui/badge"

/** The count of the unassigned, a bit louder than a plain badge but never a warning. */
export function CountBadge({ count, isAllDone }: { count: number; isAllDone: boolean }) {
  return (
    <Badge
      variant={isAllDone ? "success" : "default"}
      className="px-3 py-1 text-sm font-semibold"
    >
      {count}
    </Badge>
  )
}
