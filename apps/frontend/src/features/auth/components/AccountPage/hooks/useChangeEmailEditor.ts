import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { apiErrorCode } from "@/lib/api-client"

import { useRequestEmailChange } from "@/features/auth/components/AccountPage/hooks/useRequestEmailChange"

const createSchema = (invalid: string) =>
  z.object({ newEmail: z.string().trim().pipe(z.email(invalid)) })

type FormValues = z.infer<ReturnType<typeof createSchema>>

export function useChangeEmailEditor(onDirtyChange: (isDirty: boolean) => void) {
  const { t } = useTranslation("auth")
  const { t: tErrors } = useTranslation("errors")
  const request = useRequestEmailChange()
  const schema = useMemo(() => createSchema(t("changeEmail.errors.invalid")), [t])
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { newEmail: "" },
  })
  // Only the browser knows a change is waiting: the link is a signed token, nothing is stored.
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [isResent, setResent] = useState(false)

  const errorCode = request.isError ? apiErrorCode(request.error) : undefined
  const isFieldError = errorCode === "EMAIL_TAKEN" || errorCode === "VALIDATION_FAILED"

  const onSubmit = ({ newEmail }: FormValues) =>
    request.mutate(newEmail, {
      onSuccess: () => {
        setResent(newEmail === pendingEmail)
        setPendingEmail(newEmail)
        onDirtyChange(false)
      },
      onError: (error) => {
        const code = apiErrorCode(error)
        if (code === "EMAIL_TAKEN") form.setError("newEmail", { message: tErrors("EMAIL_TAKEN") })
        else if (code === "VALIDATION_FAILED") {
          form.setError("newEmail", { message: t("changeEmail.errors.invalid") })
        }
      },
    })

  const errorMessage =
    request.isError && (pendingEmail !== null || !isFieldError)
      ? tErrors(
          errorCode === "EMAIL_DELIVERY_FAILED" || errorCode === "EMAIL_TAKEN"
            ? errorCode
            : "UNKNOWN",
        )
      : undefined

  const edit = () => {
    if (!pendingEmail) return
    form.reset({ newEmail: pendingEmail })
    setPendingEmail(null)
    setResent(false)
    request.reset()
  }

  return {
    form,
    pendingEmail,
    isResent,
    isPending: request.isPending,
    errorMessage,
    submit: onSubmit,
    edit,
  }
}
