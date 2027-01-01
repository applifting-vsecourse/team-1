import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

/** The shape of the list while it loads: two events of two rows (Figma 27647:34812). */
export function ApplicationListSkeleton() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      className="flex flex-col gap-8"
    >
      <span className="sr-only">{t("state.loading")}</span>
      {[0, 1].map((group) => (
        <div
          key={group}
          aria-hidden="true"
          className="flex flex-col gap-3"
        >
          <Skeleton className="h-5 w-65 max-w-full" />
          <Skeleton className="h-3 w-45 max-w-full" />
          <Card className="gap-0 divide-y divide-border p-0">
            {[0, 1].map((row) => (
              <div
                key={row}
                className="flex items-center gap-4 px-4 py-4"
              >
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-3.5 w-35" />
                  <Skeleton className="h-3 w-18" />
                </div>
                <Skeleton className="hidden h-7 w-22 md:block" />
                <Skeleton className="hidden h-3 w-24 md:block" />
              </div>
            ))}
          </Card>
        </div>
      ))}
    </div>
  )
}
