import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"

import { WishNameFields } from "@/features/participant/components/WishNameFields"
import { toNameFields, toWishes } from "@/features/participant/lib/room-wishes"

export function WishesEditForm({
  idPrefix,
  saved,
  isPending,
  onSave,
  onCancel,
}: {
  idPrefix: string
  saved: string[]
  isPending: boolean
  onSave: (names: string[]) => void
  onCancel: () => void
}) {
  const { t } = useTranslation("participant")
  const [names, setNames] = useState<string[]>(() => toNameFields(saved))
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSave(toWishes(names))
      }}
    >
      <p className="text-sm text-muted-foreground">{t("roomWishes.hint")}</p>
      <WishNameFields
        idPrefix={idPrefix}
        names={names}
        onChange={setNames}
      />
      <div className="flex flex-wrap gap-3">
        <PendingButton
          isPending={isPending}
          type="submit"
          size="lg"
        >
          {t("roomWishes.save")}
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
    </form>
  )
}
