import type { UseFormRegisterReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_PHONE_INPUT_LENGTH } from "@/lib/phone"

export function ContactCard({
  registration,
  error,
}: {
  registration: UseFormRegisterReturn
  error: string | undefined
}) {
  const { t } = useTranslation("participant")
  return (
    <Card className="gap-4 p-4">
      <h2 className="text-2xl font-bold tracking-tight">{t("edit.contactHeading")}</h2>
      <div className="flex flex-col gap-2">
        <Label htmlFor="edit-phone">{t("edit.phone")}</Label>
        <Input
          id="edit-phone"
          type="tel"
          maxLength={MAX_PHONE_INPUT_LENGTH}
          aria-invalid={error !== undefined}
          aria-describedby={error ? "edit-phone-error" : undefined}
          className="h-12"
          {...registration}
        />
        {error ? (
          <p
            id="edit-phone-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{t("edit.contactHint")}</p>
    </Card>
  )
}
