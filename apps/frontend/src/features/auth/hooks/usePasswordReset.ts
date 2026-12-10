import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { authKeys } from "@/lib/auth-keys"
import { notify } from "@/lib/notify"

import { resetPassword } from "@/features/auth/api/password-reset"
import { authClient } from "@/features/auth/lib/auth-client"

export function usePasswordReset() {
  const { t } = useTranslation("auth")
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const signOut = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.signOut()
      if (error) throw new Error("Could not end the current session")
    },
    onSuccess: async () => {
      queryClient.clear()
      queryClient.setQueryData(authKeys.session(), null)
      await navigate({ to: ROUTES.organizer.login, replace: true })
    },
  })
  const reset = useMutation({
    mutationFn: ({ token, password }: { token: string; password: string }) =>
      resetPassword(token, password),
    onSuccess: () => {
      notify.success(t("changePassword.saved"))
      signOut.mutate()
    },
  })
  return { reset, signOut }
}
