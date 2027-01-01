import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export function OverviewLoading() {
  const { t } = useTranslation("economics")

  return (
    <Card
      role="status"
      className="gap-4 p-6"
    >
      <Skeleton className="h-6 bg-border" />
      <Skeleton className="h-4 bg-border" />
      <Skeleton className="h-3.5 bg-border" />
      <Skeleton className="h-6 bg-border" />
      <Skeleton className="h-3.5 bg-border" />
      <p className="text-sm text-muted-foreground">{t("loading")}</p>
    </Card>
  )
}
