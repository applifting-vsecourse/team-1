import { useEffect, useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import type { TeamMember, TeamTerm } from "@/features/team/api/team"
import { useMemberMeals } from "@/features/team/components/TeamMemberDialog/hooks/useMemberMeals"
import { useMemberSteps } from "@/features/team/components/TeamMemberDialog/hooks/useMemberSteps"
import {
  createMemberSchema,
  memberDefaults,
  toMemberInput,
  type MemberFormValues,
} from "@/features/team/components/TeamMemberDialog/lib/member-form"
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
  const create = useCreateTeamMember(eventId)
  const update = useUpdateTeamMember(eventId, member?.id ?? "")
  const mutation = member ? update : create
  const form = useForm<MemberFormValues>({
    resolver: zodResolver(schema),
    defaultValues: memberDefaults(member, new Set(terms.map(({ id }) => id))),
  })
  const { dirtyFields } = form.formState
  const hasMealEdits = Boolean(dirtyFields.mealOptionIds) || Boolean(dirtyFields.allergies)
  // A refresh must not attach another organizer's new version to a first entry already being typed.
  const mealsRead = useMemberMeals(eventId, member, !hasMealEdits && !update.isPending)
  const { meals } = mealsRead
  const { register, resetField } = form
  useEffect(() => {
    if (!meals) return
    // `resetField` skips a field it does not know, and step 2 may not have been shown yet.
    register("mealOptionIds")
    register("allergies")
    resetField("mealOptionIds", { defaultValue: meals.mealOptionIds })
    resetField("allergies", { defaultValue: meals.allergies ?? "" })
  }, [meals, register, resetField])

  const selectedTermIds = useWatch({ control: form.control, name: "termIds" })
  const lockedRooms = (termIds: string[]) =>
    lockedMemberRooms(member?.terms.filter(({ termId }) => !termIds.includes(termId)) ?? [])

  const save = (values: MemberFormValues) => {
    if (mealsRead.isMissing) return
    const input = toMemberInput(values)
    const onSuccess = () => {
      notify.success(member ? t("toast.saved") : t("toast.added"))
      onSaved()
    }
    if (member) {
      const confirmedRoomIds = lockedRooms(values.termIds).map(({ id }) => id)
      const mealsVersion = hasMealEdits ? (meals?.version ?? null) : undefined
      update.mutate({ input: { ...input, mealsVersion }, confirmedRoomIds }, { onSuccess })
    } else {
      create.mutate(input, { onSuccess })
    }
  }

  const { step, setStep, canSave, submit } = useMemberSteps({
    form,
    isEditing: member !== null,
    save,
  })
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
    mealsRead,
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
