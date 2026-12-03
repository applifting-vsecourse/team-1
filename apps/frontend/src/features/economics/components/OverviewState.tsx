import { CircleX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export function OverviewError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation(["economics", "common"])

  return (
    <div className="flex flex-col items-start gap-3">
      <Alert variant="destructive">
        <CircleX aria-hidden />
        <AlertTitle className="text-base/6 font-semibold">{t("result.loadFailed")}</AlertTitle>
      </Alert>
      <Button
        variant="outline"
        size="xl"
        className="px-5"
        onClick={onRetry}
      >
        {t("state.retry", { ns: "common" })}
      </Button>
    </div>
  )
}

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

/** Without any cost there is nothing to count with; the way out is the costs view. */
export function NoCosts({ onShowCosts }: { onShowCosts: () => void }) {
  const { t } = useTranslation("economics")

  return (
    <EmptyState
      title={t("result.emptyTitle")}
      message={t("result.emptyMessage")}
      className="mx-auto w-full max-w-102 px-12 py-14 md:px-6 md:py-22"
      action={
        <Button
          size="lg"
          className="h-12 w-full"
          onClick={onShowCosts}
        >
          {t("result.showCosts")}
        </Button>
      }
    />
  )
}
