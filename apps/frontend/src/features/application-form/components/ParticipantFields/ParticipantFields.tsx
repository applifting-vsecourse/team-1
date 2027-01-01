import { X } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"
import { AccommodationFields } from "@/features/application-form/components/ParticipantFields/AccommodationFields"
import { PersonalFields } from "@/features/application-form/components/ParticipantFields/PersonalFields"
import { TermsField } from "@/features/application-form/components/ParticipantFields/TermsField"
import type { ApplicationFormDraft } from "@/features/application-form/lib/application-form-schema"

// Figma (Design system): "DS / Registration participant"
// V07 https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15507-914 (mobile 15507-1033)
// errors https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15506-544
// #732 compact list of terms (12 / 100 terms, desktop and 360 px): https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27413-15412 (mobile 27413-16274; 100 terms 27413-15688; expanded 27413-15964)
// Individual accommodation, one box and one hint: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27443-16647
// (mobile 27443-16653), ticked with the note: 27443-16672 (mobile 27443-16700)

type ParticipantFieldsProps = {
  /** Position in the form, 0-based. */
  index: number
  terms: PublicTerm[]
  /** Any participant can be removed while at least one other participant remains. */
  onRemove?: () => void
  isDisabled?: boolean
}

/** One participant: own personal data and own choice of terms. */
// Figma (Design system v2): #516 Nepovinná zájmena účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27282-126717 (360 px: node-id=27282-126763)
export function ParticipantFields({ index, terms, onRemove, isDisabled }: ParticipantFieldsProps) {
  const { t } = useTranslation("applicationForm")
  const { control } = useFormContext<ApplicationFormDraft>()
  const [firstName, lastName] = useWatch({
    control,
    name: [`participants.${index}.firstName`, `participants.${index}.lastName`],
  })
  const number = index + 1
  const name = [firstName, lastName].filter(Boolean).join(" ").trim()

  return (
    <Card className="gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-2xl font-semibold">
          {name
            ? t("form.participantTitleNamed", { number, name })
            : t("form.participantTitle", { number })}
        </h3>
        {onRemove ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            disabled={isDisabled}
            aria-label={t("form.removeParticipantAria", { number })}
            onClick={onRemove}
          >
            <X className="size-5" />
          </Button>
        ) : null}
      </div>

      <PersonalFields index={index} />
      <TermsField
        index={index}
        terms={terms}
        isDisabled={isDisabled}
      />
      <AccommodationFields index={index} />
    </Card>
  )
}
