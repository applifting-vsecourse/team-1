import { useState } from "react"
import { matchQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { apiErrorCode } from "@/lib/api-client"
import { authKeys } from "@/lib/auth-keys"

import { joinOrganization } from "@/features/auth/api/invitation"
import { accountKeys } from "@/features/auth/api/queryKeys"
import { useSession } from "@/features/auth/hooks/useSession"
import { authClient } from "@/features/auth/lib/auth-client"

export function useReturningOrganizer({
  token,
  email,
  onInvalid,
}: {
  token: string
  email: string
  onInvalid: () => void
}) {
  const { user, isPending } = useSession()
  const isSignedIn = user?.email.toLowerCase() === email
  const [password, setPassword] = useState("")
  const client = useQueryClient()
  const navigate = useNavigate()
  const mutation = useMutation({
    mutationFn: async (): Promise<"unverified" | "invalidCredentials" | "rateLimited" | null> => {
      if (!isSignedIn) {
        const { error } = await authClient.signIn.email({ email, password, rememberMe: true })
        if (error) {
          if (error.status === 429) return "rateLimited"
          if (error.code === "EMAIL_NOT_VERIFIED") return "unverified"
          if (error.status === 401) return "invalidCredentials"
          throw new Error("Sign-in failed")
        }
        // The cookie has changed even when the invitation was cancelled during sign-in.
        // Keep the public lookup mounted so it can still show the invalid invitation.
        client.removeQueries({
          predicate: (query) =>
            !matchQuery({ queryKey: accountKeys.invitation(token), exact: true }, query) &&
            !matchQuery({ queryKey: authKeys.session(), exact: true }, query),
        })
        await client.resetQueries({ queryKey: authKeys.session(), exact: true })
      }
      await joinOrganization(token)
      return null
    },
    onSuccess: async (signInError) => {
      if (signInError) return
      client.clear()
      await navigate({ to: ROUTES.organizer.events })
    },
    onError: (error) => {
      if (apiErrorCode(error) === "INVITATION_INVALID") onInvalid()
    },
  })

  const isSubmitting = mutation.isPending || isPending
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isSubmitting) mutation.mutate()
  }
  return {
    password,
    setPassword,
    isSignedIn,
    signInError: mutation.data,
    isSubmitting,
    submit,
    error: mutation.error,
  }
}
