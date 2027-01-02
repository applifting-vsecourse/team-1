import type { TFunction } from "i18next"
import { z } from "zod"

import {
  teamGenderSchema,
  type TeamMember,
  type TeamMemberInput,
  type TeamMemberMeals,
} from "@/features/team/api/team"

export const createMemberSchema = (t: TFunction<"team">) =>
  z
    .object({
      name: z.string().trim().min(1, t("form.errors.name")),
      function: z.string().trim().min(1, t("form.errors.function")),
      email: z
        .string()
        .trim()
        .refine((value) => value === "" || z.email().safeParse(value).success, {
          message: t("form.errors.email"),
        }),
      phone: z.string().trim(),
      // Starts unset so the organizer has to choose; a wrong default would put the member in the wrong bed pool.
      gender: teamGenderSchema
        .nullable()
        .refine((value) => value !== null, t("form.errors.gender")),
      termIds: z.array(z.string()).min(1, t("form.errors.terms")),
      mealOptionIds: z.array(z.string()),
      allergies: z.string().trim(),
    })
    .refine((values) => values.email !== "" || values.phone !== "", {
      message: t("form.errors.contact"),
      path: ["email"],
    })

export type MemberFormValues = z.input<ReturnType<typeof createMemberSchema>>

/** `activeTermIds` are the terms the form offers; a stay in a cancelled one is not sent back, or the update would be refused. */
export function memberDefaults(
  member: TeamMember | null,
  activeTermIds?: ReadonlySet<string>,
  meals?: TeamMemberMeals,
): MemberFormValues {
  return {
    name: member?.name ?? "",
    function: member?.function ?? "",
    email: member?.email ?? "",
    phone: member?.phone ?? "",
    gender: member?.gender ?? null,
    termIds:
      member?.terms
        .map((term) => term.termId)
        .filter((id) => !activeTermIds || activeTermIds.has(id)) ?? [],
    mealOptionIds: meals?.mealOptionIds ?? [],
    allergies: meals?.allergies ?? "",
  }
}

export function toMemberInput(values: MemberFormValues): TeamMemberInput {
  return {
    name: values.name.trim(),
    function: values.function.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    gender: values.gender!,
    termIds: values.termIds,
    mealOptionIds: values.mealOptionIds,
    allergies: values.allergies.trim(),
  }
}
