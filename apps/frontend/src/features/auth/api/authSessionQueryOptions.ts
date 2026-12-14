import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { authKeys } from "@/lib/auth-keys"

import { authClient } from "@/features/auth/lib/auth-client"
import { isPassingSessionError, SessionLoadError } from "@/features/auth/lib/session-error"

// `accountType`, `mustSetPassword` and `locale` are BetterAuth additional fields set by
// the server (apps/backend/src/shared/auth/config/better-auth.config.ts).
export const accountTypeSchema = z.enum(["ORGANIZER", "PARTICIPANT", "ADMIN"])
export type AccountType = z.infer<typeof accountTypeSchema>

export const localeSchema = z.enum(["en", "cs"])
export type Locale = z.infer<typeof localeSchema>

export const sessionUserSchema = z.object({
  id: z.string(),
  email: z.string(),
  name: z.string(),
  accountType: accountTypeSchema,
  mustSetPassword: z.boolean(),
  // Preferred language of the account (UI and e-mails); null until the user chooses one
  // (BetterAuth additional field, D-069).
  locale: localeSchema.nullable().catch(null),
})
export type SessionUser = z.infer<typeof sessionUserSchema>

export type Session = {
  user: SessionUser
} | null

// Every signed-in page waits for the session in `beforeLoad`, so one failed request during a
// backend restart would show the error page. The default delay grows between attempts (1, 2, 4 s).
const SESSION_RETRIES = 3

export const authSessionQueryOptions = () =>
  queryOptions({
    queryKey: authKeys.session(),
    queryFn: async (): Promise<Session> => {
      const { data, error } = await authClient.getSession()
      if (error) throw new SessionLoadError(error.status, error.message)
      if (!data?.user) return null
      return { user: sessionUserSchema.parse(data.user) }
    },
    staleTime: 30_000,
    retry: (failures, error) => failures < SESSION_RETRIES && isPassingSessionError(error),
  })
