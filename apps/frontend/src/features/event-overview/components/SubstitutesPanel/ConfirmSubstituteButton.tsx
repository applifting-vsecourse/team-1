import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { Substitute } from "@/features/event-overview/api/substitutes"
import { substituteName } from "@/features/event-overview/lib/substitutes"

export function ConfirmSubstituteButton({
  item,
  onChoose,
}: {
  item: Substitute
  onChoose: (item: Substitute) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Button
      variant="outline"
      className="relative w-full md:w-auto md:min-w-48"
      aria-label={`${t("substitutes.confirm")}: ${substituteName(item)}`}
      onClick={() => onChoose(item)}
    >
      {t("substitutes.confirm")}
    </Button>
  )
}
