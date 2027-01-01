import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"

/** Without any cost there is nothing to count with; the way out is the costs view. */
export function NoCosts({ onShowCosts }: { onShowCosts: () => void }) {
  const { t } = useTranslation("economics")

  return (
    <EmptyState
      title={t("result.emptyTitle")}
      message={t("result.emptyMessage")}
      className="mx-auto w-full max-w-102 px-12 py-12 md:px-6 md:py-22"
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
