import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { apiErrorCode } from "@/lib/api-client"

import { acceptInvitation } from "@/features/auth/api/invitation"
import { MIN_PASSWORD_LENGTH } from "@/features/auth/components/PasswordRule/PasswordRule"
import { authClient } from "@/features/auth/lib/auth-client"

export function useInvitationForm({
  token,
  email,
  onInvalid,
}: {
  token: string
  email: string
  onInvalid: () => void
}) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [name, setName] = useState("")
  const [password, setPassword] = useState("")
  const [isSubmitted, setIsSubmitted] = useState(false)
  const isValidName = name.trim().length > 0
  const isValidPassword = password.length >= MIN_PASSWORD_LENGTH
  const mutation = useMutation({
    mutationFn: async () => {
      await acceptInvitation({ token, name: name.trim(), password })
      const { error } = await authClient.signIn.email({ email, password, rememberMe: true })
      // The account exists by now; signing in by hand is the way on.
      return { isSignedIn: !error }
    },
    onSuccess: async ({ isSignedIn }) => {
      // Whoever was signed in here before leaves nothing behind.
      client.clear()
      await navigate({ to: isSignedIn ? ROUTES.organizer.events : ROUTES.organizer.login })
    },
    onError: (error) => {
      if (apiErrorCode(error) === "INVITATION_INVALID") onInvalid()
    },
  })

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSubmitted(true)
    if (isValidName && isValidPassword && !mutation.isPending) mutation.mutate()
  }

  return {
    name,
    setName,
    password,
    setPassword,
    hasNameError: isSubmitted && !isValidName,
    hasPasswordError: isSubmitted && !isValidPassword,
    mutation,
    submit,
  }
}
