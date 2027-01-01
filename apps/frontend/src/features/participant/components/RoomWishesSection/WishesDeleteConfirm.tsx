import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"

export function WishesDeleteConfirm({
  isPending,
  onConfirm,
  onCancel,
}: {
  isPending: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-semibold">{t("roomWishes.deleteTitle")}</h3>
      <p className="text-sm text-muted-foreground">{t("roomWishes.deleteBody")}</p>
      <div className="flex flex-wrap gap-3">
        <PendingButton
          isPending={isPending}
          type="button"
          variant="destructive"
          size="lg"
          onClick={onConfirm}
        >
          {t("roomWishes.deleteConfirm")}
        </PendingButton>
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={onCancel}
        >
          {t("roomWishes.cancel")}
        </Button>
      </div>
    </div>
  )
}
