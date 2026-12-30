import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { accountKeys } from "@/features/auth/api/queryKeys"

const invitationSchema = z.object({
  email: z.string(),
  existingAccount: z.boolean(),
  organizationName: z.string(),
  inviterName: z.string().nullable(),
})

export const invitationQueryOptions = (token: string) =>
  queryOptions({
    queryKey: accountKeys.invitation(token),
    queryFn: async () =>
      invitationSchema.parse(
        await api.post("public/invitations/lookup", { json: { token } }).json(),
      ),
    retry: false,
  })

export async function acceptInvitation(input: {
  token: string
  name: string
  password: string
}): Promise<void> {
  await api.post("public/invitations/accept", { json: input })
}

export async function joinOrganization(token: string): Promise<void> {
  await api.post("public/invitations/join", { json: { token } })
}
