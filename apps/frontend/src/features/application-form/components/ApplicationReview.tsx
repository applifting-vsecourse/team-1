import { CircleCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import Edit from "@/assets/motion/review-edit.svg?react"
import { DetailItem } from "@/components/molecules/DetailItem"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"
import { ApplicationReviewParticipant } from "@/features/application-form/components/ApplicationReviewParticipant"
import { PrivacyPolicyLink } from "@/features/application-form/components/PrivacyPolicyLink"
import type { ApplicationFormValues } from "@/features/application-form/lib/application-form-schema"

export type ReviewField = "email" | `participants.${number}.firstName`

type Props = {
  values: ApplicationFormValues
  terms: PublicTerm[]
  isSubmitting: boolean
  onEdit: (field: ReviewField) => void
}

function EditAction({
  label,
  onClick,
  isDisabled,
}: {
  label: string
  onClick: () => void
  isDisabled: boolean
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      tooltip
      tooltipClassName="max-md:hidden"
      aria-label={label}
      disabled={isDisabled}
      onClick={onClick}
      className="px-2 text-link md:size-control"
    >
      <Edit
        aria-hidden="true"
        className="hidden md:block"
      />
      <span className="md:hidden">{label}</span>
    </Button>
  )
}

// Figma v2: US-23 / Kontrola přihlášky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15506-941 (mobile 15506-1081).
export function ApplicationReview({ values, terms, isSubmitting, onEdit }: Props) {
  const { t } = useTranslation("applicationForm")
  return (
    <div className="review-content flex min-w-0 flex-col gap-4">
      <Card className="gap-2 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold md:text-2xl">{t("review.contact")}</h2>
          <EditAction
            label={t("review.editContact")}
            onClick={() => onEdit("email")}
            isDisabled={isSubmitting}
          />
        </div>
        <DetailItem label={t("review.email")}>{values.email}</DetailItem>
      </Card>
      {values.participants.map((person, index) => (
        <ApplicationReviewParticipant
          key={index}
          person={person}
          terms={terms}
          editAction={
            <EditAction
              label={t("review.editDetails")}
              onClick={() => onEdit(`participants.${index}.firstName`)}
              isDisabled={isSubmitting}
            />
          }
        />
      ))}
      {/* Figma v2: consent row · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27444-16671 (mobile 27444-16679) */}
      <div className="flex flex-col gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-3">
        <p className="flex items-start gap-2">
          <CircleCheck
            aria-hidden
            className="mt-0.5 size-5 shrink-0 text-primary"
          />
          {t("review.consentGiven")}
        </p>
        <PrivacyPolicyLink className="h-auto min-h-8 text-base font-normal text-link md:self-auto" />
      </div>
    </div>
  )
}
