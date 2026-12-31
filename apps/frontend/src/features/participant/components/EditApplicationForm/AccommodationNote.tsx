import type { UseFormRegisterReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { CharacterCounter } from "@/components/atoms/CharacterCounter"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { MAX_ACCOMMODATION_NOTE_LENGTH } from "@/lib/participant-schema"

export function AccommodationNote({
  registration,
  error,
  length,
}: {
  registration: UseFormRegisterReturn | undefined
  error: string | undefined
  length: number
}) {
  const { t } = useTranslation("participant")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="edit-accommodation">{t("edit.accommodationRequest")}</Label>
      <Textarea
        id="edit-accommodation"
        aria-invalid={error !== undefined}
        aria-describedby={error ? "edit-accommodation-error" : undefined}
        className="min-h-32"
        {...registration}
      />
      <div className="flex items-start gap-3">
        <p className="flex-1 text-sm text-muted-foreground">{t("edit.accommodationRequestHint")}</p>
        {error ? (
          <p
            id="edit-accommodation-error"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        <CharacterCounter
          count={length}
          max={MAX_ACCOMMODATION_NOTE_LENGTH}
        />
      </div>
    </div>
  )
}
