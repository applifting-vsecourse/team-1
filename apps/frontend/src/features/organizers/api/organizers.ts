import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { organizerKeys } from "@/lib/queryKeys"

const invitationSchema = z.object({ id: z.string(), email: z.string() })

const organizersSchema = z.object({
  members: z.array(z.object({ userId: z.string(), name: z.string(), email: z.string() })),
  invitations: z.array(invitationSchema),
})

export type Member = z.infer<typeof organizersSchema>["members"][number]
export type Invitation = z.infer<typeof invitationSchema>

export const organizersKeys = {
  list: (organizationId: string) => [...organizerKeys.all(), "members", organizationId] as const,
}

const path = (organizationId: string) => `organizer/organizations/${organizationId}`

export const organizersQueryOptions = (organizationId: string) =>
  queryOptions({
    queryKey: organizersKeys.list(organizationId),
    queryFn: async () =>
      organizersSchema.parse(await api.get(`${path(organizationId)}/members`).json()),
  })

export async function inviteOrganizer(organizationId: string, email: string): Promise<Invitation> {
  return invitationSchema.parse(
    await api.post(`${path(organizationId)}/invitations`, { json: { email } }).json(),
  )
}

export async function cancelInvitation(organizationId: string, id: string): Promise<void> {
  await api.delete(`${path(organizationId)}/invitations/${id}`)
}

export async function removeOrganizer(organizationId: string, userId: string): Promise<void> {
  await api.delete(`${path(organizationId)}/members/${userId}`)
}
