import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { participantApplicationKeys } from "@/features/participant/api/queryKeys"

const entrySchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  authorName: z.string(),
  changedFields: z.array(z.string()),
})

const editableApplicationSchema = z.object({
  id: z.string(),
  eventName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  birthDate: z.string(),
  pronouns: z.string().nullable(),
  phone: z.string().nullable(),
  individualAccommodation: z.boolean(),
  accommodationRequest: z.string().nullable(),
  history: z.array(entrySchema),
})

export type EditableApplication = z.infer<typeof editableApplicationSchema>
export type EditApplicationInput = Pick<
  EditableApplication,
  | "firstName"
  | "lastName"
  | "birthDate"
  | "phone"
  | "individualAccommodation"
  | "accommodationRequest"
> & { pronouns?: string | null }

export const applicationEditQueryOptions = (id: string) =>
  queryOptions({
    queryKey: participantApplicationKeys.edit(id),
    queryFn: async (): Promise<EditableApplication> =>
      editableApplicationSchema.parse(
        await api.get(`participant/applications/${encodeURIComponent(id)}/edit`).json(),
      ),
  })

export async function saveApplicationEdit(
  id: string,
  input: EditApplicationInput,
): Promise<EditableApplication> {
  return editableApplicationSchema.parse(
    await api
      .put(`participant/applications/${encodeURIComponent(id)}/edit`, { json: input })
      .json(),
  )
}
