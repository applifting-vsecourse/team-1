import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import type { TeamMember, TeamTerm } from "@/features/team/api/team"
import {
  createMemberSchema,
  memberDefaults,
  toMemberInput,
  type MemberFormValues,
} from "@/features/team/components/TeamMemberDialog/lib/member-form"
import {
  STAY_FIELDS,
  stepWithError,
  type MemberStep,
} from "@/features/team/components/TeamMemberDialog/lib/member-steps"
import { useCreateTeamMember, useUpdateTeamMember } from "@/features/team/hooks/useTeamMutations"
import { lockedMemberRooms } from "@/features/team/lib/locked-member-rooms"

/** The form of a new or edited member, its two steps and the locked rooms the edit takes them out of. */
export function useTeamMemberForm({
  eventId,
  terms,
  member,
  onSaved,
}: {
  eventId: string
  terms: TeamTerm[]
  member: TeamMember | null
  onSaved: () => void
}) {
  const { t } = useTranslation("team")
  const schema = useMemo(() => createMemberSchema(t), [t])
  const form = useForm<MemberFormValues>({
    resolver: zodResolver(schema),
    defaultValues: memberDefaults(member, new Set(terms.map(({ id }) => id))),
  })
  const create = useCreateTeamMember(eventId)
  const update = useUpdateTeamMember(eventId, member?.id ?? "")
  const mutation = member ? update : create
  const [step, setStep] = useState<MemberStep>(1)
  // An edited member is already valid, so it can be saved from either step.
  const canSave = member !== null || step === 2

  const selectedTermIds = useWatch({ control: form.control, name: "termIds" })
  const lockedRooms = (termIds: string[]) =>
    lockedMemberRooms(member?.terms.filter(({ termId }) => !termIds.includes(termId)) ?? [])

  const save = (values: MemberFormValues) => {
    const input = toMemberInput(values)
    const onSuccess = () => {
      notify.success(member ? t("toast.saved") : t("toast.added"))
      onSaved()
    }
    if (member) {
      const confirmedRoomIds = lockedRooms(values.termIds).map(({ id }) => id)
      update.mutate({ input, confirmedRoomIds }, { onSuccess })
    } else {
      create.mutate(input, { onSuccess })
    }
  }

  const submit = form.handleSubmit(
    (values) => (canSave ? save(values) : setStep(2)),
    (errors) => {
      const wrongStep = stepWithError(errors)
      // "Next" checks only step 1: what is missing in step 2 is not a mistake yet.
      if (!canSave && wrongStep === 2) form.clearErrors(STAY_FIELDS)
      setStep(wrongStep)
    },
  )
  const goBack = () => {
    mutation.reset()
    setStep(1)
  }

  const affectedRooms = lockedRooms(selectedTermIds)
  const submitLabel = affectedRooms.length
    ? "form.confirmLockedEdit"
    : member
      ? "form.submitEdit"
      : "form.submitAdd"

  return {
    form,
    submit,
    step,
    setStep,
    goBack,
    canSave,
    error: mutation.error,
    isPending: mutation.isPending,
    affectedRooms,
    submitLabel,
  } as const
}
