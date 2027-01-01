import { useFormContext, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { CharacterCounter } from "@/components/atoms/CharacterCounter"
import { Checkbox } from "@/components/ui/checkbox"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Textarea } from "@/components/ui/textarea"
import { MAX_ACCOMMODATION_NOTE_LENGTH } from "@/lib/participant-schema"

import { individualAnchor } from "@/features/application-form/components/ParticipantFields/lib/individual-anchor"
import type { ApplicationFormDraft } from "@/features/application-form/lib/application-form-schema"

/** The request for individual accommodation of one participant, with its note. */
export function AccommodationFields({ index }: { index: number }) {
  const { t } = useTranslation("applicationForm")
  const { control } = useFormContext<ApplicationFormDraft>()
  const isIndividual = useWatch({
    control,
    name: `participants.${index}.individualAccommodation`,
  })
  // Below the terms, set off by a hairline; the note appears once the box is ticked.
  return (
    <div className="flex flex-col gap-4 border-t border-border pt-4">
      <FormField
        control={control}
        name={`participants.${index}.individualAccommodation`}
        render={({ field }) => (
          <FormItem className="gap-1">
            <div
              id={individualAnchor(index)}
              className="flex min-h-control items-center gap-3"
            >
              <FormControl>
                <Checkbox
                  className="size-5"
                  checked={field.value}
                  onCheckedChange={(isChecked) => field.onChange(isChecked === true)}
                  onBlur={field.onBlur}
                />
              </FormControl>
              <FormLabel className="flex-1 cursor-pointer self-stretch leading-5 font-normal">
                {t("form.individualAccommodation")}
              </FormLabel>
            </div>
            <FormDescription className="pl-8 text-sm">
              {t("form.individualAccommodationHint")}
            </FormDescription>
          </FormItem>
        )}
      />
      {/* Revealed under the box (GOV.UK conditional reveal), indented like the hint. */}
      {isIndividual ? (
        <FormField
          control={control}
          name={`participants.${index}.accommodationRequest`}
          render={({ field }) => (
            <FormItem className="pl-8">
              <FormLabel>{t("form.accommodationRequest")}</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  className="min-h-32"
                />
              </FormControl>
              <div className="flex items-start gap-3">
                <FormMessage />
                <CharacterCounter
                  count={field.value.length}
                  max={MAX_ACCOMMODATION_NOTE_LENGTH}
                />
              </div>
            </FormItem>
          )}
        />
      ) : null}
    </div>
  )
}
