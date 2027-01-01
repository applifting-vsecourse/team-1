import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

export function WishesSaved({
  names,
  isClosed,
  onStartEditing,
  onDelete,
}: {
  names: string[]
  isClosed: boolean
  onStartEditing: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex flex-col items-start gap-4">
      <p>{names.join(", ")}</p>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={isClosed}
          onClick={onStartEditing}
        >
          {t("roomWishes.edit")}
        </Button>
        <Button
          type="button"
          variant="destructive"
          size="lg"
          disabled={isClosed}
          onClick={onDelete}
        >
          {t("roomWishes.delete")}
        </Button>
      </div>
    </div>
  )
}
