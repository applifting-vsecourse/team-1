import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useNavigate, useRouter } from "@tanstack/react-router"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { ROUTES } from "@/app/routes"
import { notify } from "@/lib/notify"

import {
  ChangePasswordError,
  INVALID_PASSWORD,
  useChangePassword,
} from "@/features/auth/components/AccountPage/hooks/useChangePassword"
import { useSession } from "@/features/auth/hooks/useSession"
import { accountHome } from "@/features/auth/lib/account-home"

const MIN_PASSWORD_LENGTH = 8

const createSchema = (messages: { required: string; tooShort: string }) =>
  z.object({
    currentPassword: z.string().min(1, messages.required),
    newPassword: z.string().min(MIN_PASSWORD_LENGTH, messages.tooShort),
  })

export type ChangePasswordValues = z.infer<ReturnType<typeof createSchema>>

const emptyValues: ChangePasswordValues = { currentPassword: "", newPassword: "" }

/** The current and the new password; `onDone` runs after the change is saved. */
export function useChangePasswordForm(onDone?: () => void) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const changePassword = useChangePassword()
  const router = useRouter()
  const navigate = useNavigate()
  const { user } = useSession()
  const schema = useMemo(
    () =>
      createSchema({
        required: tErrors("VALIDATION_FAILED"),
        tooShort: t("changePassword.hint"),
      }),
    [t, tErrors],
  )
  const form = useForm<ChangePasswordValues>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues,
  })
  const { errors } = form.formState

  const onSubmit = async (values: ChangePasswordValues) => {
    try {
      await changePassword.mutateAsync(values)
    } catch (error) {
      if (error instanceof ChangePasswordError && error.code === INVALID_PASSWORD) {
        // Frame „Nesprávné současné heslo“: the typed value stays, the field is marked.
        form.setError("currentPassword", { message: t("changePassword.errors.currentIncorrect") })
      }
      return
    }
    form.reset(emptyValues)
    notify.success(t("changePassword.saved"))
    onDone?.()
  }

  // „Zpět“ leaves the page: the previous in-app page, or the area home when the
  // account page was opened directly.
  const goBack = () => {
    if (router.history.canGoBack()) {
      router.history.back()
      return
    }
    void navigate({ to: user ? accountHome(user) : ROUTES.home })
  }

  return {
    form,
    submit: form.handleSubmit(onSubmit),
    goBack,
    isPending: changePassword.isPending,
    isFailureShown: changePassword.isError && errors.currentPassword === undefined,
    isNewPasswordInvalid: Boolean(errors.newPassword),
  }
}
