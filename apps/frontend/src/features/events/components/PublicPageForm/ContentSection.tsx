import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import { LabelledField } from "./LabelledField"
import type { PublicPageSectionProps } from "./types"

export function ContentSection({ values, errors, onChange }: PublicPageSectionProps) {
  const { t } = useTranslation("events")
  return (
    <section className="flex flex-col gap-4">
      <h4 className="text-base font-semibold tracking-tight">{t("publicPage.contentTitle")}</h4>
      <LabelledField
        id="public-page-name"
        label={t("publicPage.name")}
        error={errors.name}
      >
        {(control) => (
          <Input
            {...control}
            value={values.name}
            maxLength={200}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        )}
      </LabelledField>
      <LabelledField
        id="public-page-description"
        label={t("publicPage.description")}
        error={errors.description}
      >
        {(control) => (
          <Textarea
            {...control}
            value={values.description}
            maxLength={5000}
            onChange={(e) => onChange({ description: e.target.value })}
          />
        )}
      </LabelledField>
      <LabelledField
        id="public-page-location"
        label={t("publicPage.location")}
        error={errors.location}
      >
        {(control) => (
          <Input
            {...control}
            value={values.location}
            maxLength={200}
            onChange={(e) => onChange({ location: e.target.value })}
          />
        )}
      </LabelledField>
    </section>
  )
}
