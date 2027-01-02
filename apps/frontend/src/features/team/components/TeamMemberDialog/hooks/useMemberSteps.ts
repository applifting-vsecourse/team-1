import { useState } from "react"
import type { UseFormReturn } from "react-hook-form"

import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"
import {
  STAY_FIELDS,
  stepWithError,
  type MemberStep,
} from "@/features/team/components/TeamMemberDialog/lib/member-steps"

/** The two steps of the dialog: a new member goes through both, an edited one is saved from either. */
export function useMemberSteps({
  form,
  isEditing,
  save,
}: {
  form: UseFormReturn<MemberFormValues>
  isEditing: boolean
  save: (values: MemberFormValues) => void
}) {
  const [step, setStep] = useState<MemberStep>(1)
  const canSave = isEditing || step === 2
  const submit = form.handleSubmit(
    (values) => (canSave ? save(values) : setStep(2)),
    (errors) => {
      const wrongStep = stepWithError(errors)
      // "Next" checks only step 1: what is missing in step 2 is not a mistake yet.
      if (!canSave && wrongStep === 2) form.clearErrors(STAY_FIELDS)
      setStep(wrongStep)
    },
  )
  return { step, setStep, canSave, submit } as const
}
