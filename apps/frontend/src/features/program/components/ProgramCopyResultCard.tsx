import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { ProgramCopyResult } from "@/features/program/api/program"
import { CopyProgramOverlaps } from "@/features/program/components/CopyProgramOverlaps"
import { formatDayHeader, timeRange } from "@/features/program/lib/days"

/** Summary of a finished program copy: counts, overlaps and the copied blocks. */
export function ProgramCopyResultCard({
  result,
  overlaps,
}: {
  result: ProgramCopyResult
  overlaps: ProgramCopyResult["overlaps"]
}) {
  const { t } = useTranslation("program")
  return (
    <Card className="min-w-0 gap-3 p-4">
      <p className="text-sm font-semibold">
        {t("copy.resultTitle", { count: result.copied, copied: result.copied })}
        {result.skipped > 0 ? ` · ${t("copy.resultSkipped", { count: result.skipped })}` : ""}
      </p>
      <CopyProgramOverlaps overlaps={overlaps} />
      {result.blocks?.length ? (
        <ul
          aria-label={t("copy.copiedBlocks")}
          className="grid grid-cols-1 gap-2 md:grid-cols-3"
        >
          {result.blocks.map((block, index) => (
            <li
              key={index}
              className="min-w-0 space-y-1 rounded-lg border bg-muted p-3"
            >
              <p className="text-xs text-muted-foreground">{formatDayHeader(block.date).date}</p>
              <p className="text-sm font-semibold break-words">{block.name}</p>
              <p className="text-sm">
                {timeRange(block)}
                {block.place && ` · ${block.place}`}
              </p>
              {block.description && (
                <p className="text-sm break-words text-muted-foreground">{block.description}</p>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  )
}
