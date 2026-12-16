import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { translatedErrorMessage } from "@/lib/api-client"
import { applicationsKeyOf } from "@/lib/queryKeys"

import { saveRoomWishes } from "@/features/participant/api/applications"
import { participantApplicationKeys } from "@/features/participant/api/queryKeys"
import type { WishesTerm } from "@/features/participant/components/RoomWishes"

const MAX_WISHES = 3
const MAX_NAME_LENGTH = 100

export function RoomWishesForm({
  applicationId,
  term,
  onClose,
  onBack,
}: {
  applicationId: string
  term: WishesTerm
  onClose: () => void
  onBack?: () => void
}) {
  const { t } = useTranslation(["participant", "common"])
  const client = useQueryClient()
  const saved = term.roomWishes ?? []
  const [names, setNames] = useState(() =>
    Array.from({ length: MAX_WISHES }, (_, index) => saved[index] ?? ""),
  )
  const mutation = useMutation({
    mutationKey: participantApplicationKeys.roomWishes(applicationId, term.termId),
    mutationFn: (next: string[]) =>
      saveRoomWishes(applicationId, term.termId, next, false, "participant"),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: applicationsKeyOf("participant") })
      onClose()
    },
  })

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!mutation.isPending) {
          mutation.mutate(names.map((name) => name.trim()).filter((name) => name !== ""))
        }
      }}
    >
      <p className="text-sm text-muted-foreground">{t("roomWishes.hint")}</p>
      {names.map((name, index) => {
        const id = `wishes-${term.termId}-${index}`
        return (
          <div
            key={id}
            className="flex flex-col gap-2"
          >
            <Label htmlFor={id}>{t("roomWishes.nameLabel", { n: index + 1 })}</Label>
            <Input
              disabled={mutation.isPending}
              id={id}
              value={name}
              maxLength={MAX_NAME_LENGTH}
              placeholder={t("roomWishes.placeholder")}
              onChange={(event) =>
                setNames(names.map((item, i) => (i === index ? event.target.value : item)))
              }
            />
          </div>
        )
      })}
      {mutation.error ? (
        <Alert variant="destructive">
          <AlertDescription>
            {translatedErrorMessage(mutation.error) ?? t("detail.steps.wishesSaveFailed")}
          </AlertDescription>
        </Alert>
      ) : null}
      <DialogFooter>
        {saved.length > 0 ? (
          <PendingButton
            isPending={mutation.isPending}
            type="button"
            variant="destructive"
            size="lg"
            onClick={() => mutation.mutate([])}
          >
            {t("roomWishes.delete")}
          </PendingButton>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="lg"
          disabled={mutation.isPending}
          onClick={onBack ?? onClose}
        >
          {t(onBack ? "common:dialogStep.back" : "roomWishes.cancel")}
        </Button>
        <PendingButton
          isPending={mutation.isPending}
          type="submit"
          size="lg"
        >
          {t("roomWishes.save")}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
