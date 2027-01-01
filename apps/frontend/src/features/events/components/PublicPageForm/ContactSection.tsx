import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"

import { LabelledField } from "./LabelledField"
import type { PublicPageSectionProps } from "./types"

const MAX_EMAIL_LENGTH = 200

export function ContactSection({ values, errors, onChange }: PublicPageSectionProps) {
  const { t } = useTranslation("events")
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6">
      <h4 className="text-base font-semibold tracking-tight">{t("publicPage.contactTitle")}</h4>
      <div className="grid gap-4 sm:grid-cols-2">
        <LabelledField
          id="public-page-email"
          label={t("publicPage.contactEmail")}
          error={errors.contactEmail}
        >
          {(control) => (
            <Input
              {...control}
              type="email"
              value={values.contactEmail}
              maxLength={MAX_EMAIL_LENGTH}
              onChange={(e) => onChange({ contactEmail: e.target.value })}
            />
          )}
        </LabelledField>
        <LabelledField
          id="public-page-phone"
          label={t("publicPage.contactPhone")}
          error={errors.contactPhone}
        >
          {(control) => (
            <Input
              {...control}
              type="tel"
              inputMode="tel"
              value={values.contactPhone}
              maxLength={50}
              onChange={(e) => onChange({ contactPhone: e.target.value })}
            />
          )}
        </LabelledField>
      </div>
    </section>
  )
}
