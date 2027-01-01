import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, type Resolver } from "react-hook-form"
import { useTranslation } from "react-i18next"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { useRestoredDraft } from "@/features/application-form/components/ApplicationForm/hooks/useApplicationDraft"
import { emptyApplicationDraft } from "@/features/application-form/lib/application-draft"
import {
  createApplicationFormSchema,
  type ApplicationFormDraft,
  type ApplicationFormValues,
} from "@/features/application-form/lib/application-form-schema"

/** The form of the application, filled from the draft kept under `draftKey`. */
export function useApplicationForm(terms: PublicEvent["terms"], draftKey?: string) {
  const { t } = useTranslation("applicationForm")
  const schema = useMemo(() => createApplicationFormSchema(t), [t])
  const restoredDraft = useRestoredDraft(draftKey, terms)
  const form = useForm<ApplicationFormDraft, unknown, ApplicationFormValues>({
    // The schema is the stricter twin of the draft: it also demands a gender.
    resolver: zodResolver(schema) as Resolver<ApplicationFormDraft, unknown, ApplicationFormValues>,
    defaultValues: restoredDraft ?? emptyApplicationDraft(),
    // Our own handler (`useInvalidSubmitFocus`): it also reaches selects and checkbox tiles and clears
    // the sticky header.
    shouldFocusError: false,
  })
  return { form, isRestored: Boolean(restoredDraft) }
}
