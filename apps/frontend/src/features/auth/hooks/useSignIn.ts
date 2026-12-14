import { useMutation, useQueryClient } from "@tanstack/react-query"

import { authKeys } from "@/lib/auth-keys"

import {
  authSessionQueryOptions,
  type AccountType,
} from "@/features/auth/api/authSessionQueryOptions"
import { authClient } from "@/features/auth/lib/auth-client"
import { AuthRequestError } from "@/features/auth/lib/auth-request-error"

type SignInInput = {
  email: string
  password: string
  rememberMe?: boolean
}

/**
 * Signs in on one of the two login pages. `accountType` is the area the page
 * belongs to: valid credentials of the other kind are treated like wrong ones
 * (the session is ended again), so nobody lands on a 403 right after signing in.
 */
export function useSignIn(accountType: AccountType | AccountType[]) {
  const allowed = Array.isArray(accountType) ? accountType : [accountType]
  const queryClient = useQueryClient()

  return useMutation({
    // `rememberMe: false` makes better-auth end the session after 24 h, or when
    // the browser closes, and never extend it. There is no checkbox to opt out.
    mutationFn: async ({ email, password, rememberMe = true }: SignInInput) => {
      const { error } = await authClient.signIn.email({ email, password, rememberMe })
      if (error) throw new AuthRequestError(error.message ?? "Sign in failed", error.status)

      // Load the new session now. Invalidating is not enough: the cache still
      // holds "signed out" and the guards of the next page would trust it.
      const session = await queryClient.fetchQuery({ ...authSessionQueryOptions(), staleTime: 0 })
      if (!session || !allowed.includes(session.user.accountType)) {
        await authClient.signOut()
        queryClient.setQueryData(authKeys.session(), null)
        throw new Error("Wrong account type for this sign-in page")
      }
      return session.user
    },
  })
}
