import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { accountKeys } from "@/features/auth/api/queryKeys"

const organizationSchema = z.object({
  id: z.string(),
  name: z.string(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  bankAccount: z.string(),
})

export type OrganizationProfile = z.infer<typeof organizationSchema>

const myOrganizationsSchema = z.object({
  organizations: z.array(z.object({ id: z.string(), name: z.string() })),
  hasLostAccess: z.boolean().default(false),
})

export const myOnboardingOrganizationsQueryOptions = () =>
  queryOptions({
    queryKey: accountKeys.onboardingOrganizations(),
    queryFn: async () => myOrganizationsSchema.parse(await api.get("me").json()).organizations,
  })

/** An invited organizer who was removed: the app explains it instead of offering onboarding. */
export const lostAccessQueryOptions = () =>
  queryOptions({
    queryKey: accountKeys.lostAccess(),
    queryFn: async () => myOrganizationsSchema.parse(await api.get("me").json()).hasLostAccess,
  })

export const organizationProfileQueryOptions = (id: string) =>
  queryOptions({
    queryKey: accountKeys.onboardingOrganization(id),
    queryFn: async (): Promise<OrganizationProfile> =>
      organizationSchema.parse(await api.get(`organizer/organizations/${id}`).json()),
  })

export async function createOrganization(name: string): Promise<OrganizationProfile> {
  return organizationSchema.parse(
    await api.post("organizer/organizations", { json: { name } }).json(),
  )
}

export async function saveOrganizationProfile(
  id: string,
  input: { contactEmail: string; contactPhone?: string; bankAccount: string },
): Promise<OrganizationProfile> {
  return organizationSchema.parse(
    await api.put(`organizer/organizations/${id}/profile`, { json: input }).json(),
  )
}
