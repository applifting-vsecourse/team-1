import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Form } from "@/components/ui/form"

import { ChangePasswordFields } from "@/features/auth/components/AccountPage/ChangePasswordFields"
import { useChangePasswordForm } from "@/features/auth/components/AccountPage/hooks/useChangePasswordForm"

/**
 * The „Zabezpečení“ tab of the account settings: the signed-in user changes
 * their password — the current one and a new one of at least 8 characters.
 * BetterAuth does the change (black box).
 */
export function ChangePasswordForm({
  onClose,
}: {
  /** Inline in a settings row: „Zrušit“ in place of „Zpět“ closes it, and so does a change. */
  onClose?: () => void
} = {}) {
  const { t } = useTranslation(["auth", "common"])
  const { t: tErrors } = useTranslation("errors")
  const { form, submit, goBack, isPending, isFailureShown, isNewPasswordInvalid } =
    useChangePasswordForm(onClose)

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
      >
        <ChangePasswordFields control={form.control} />

        {isNewPasswordInvalid ? null : (
          <p className="text-sm text-muted-foreground">{t("changePassword.hint")}</p>
        )}

        {isFailureShown ? (
          <Alert variant="destructive">
            <CircleAlert />
            <AlertDescription>{tErrors("UNKNOWN")}</AlertDescription>
          </Alert>
        ) : null}

        {/* Desktop: secondary left, primary right; phone: primary on top (Togena / Dialog actions).
            Inline in the settings row: the primary first, then a quiet „Zrušit“ (Figma 19504:9261). */}
        <div
          className={
            onClose ? "flex flex-col gap-3 md:flex-row" : "flex flex-col-reverse gap-3 md:flex-row"
          }
        >
          {onClose ? null : (
            <Button
              variant="outline"
              size="lg"
              onClick={goBack}
            >
              {t("changePassword.back")}
            </Button>
          )}
          <PendingButton
            type="submit"
            size="lg"
            className={onClose ? "h-12 rounded-lg md:w-45" : "h-12 rounded-lg md:flex-1"}
            isPending={isPending}
          >
            {isPending ? t("state.saving", { ns: "common" }) : t("changePassword.submit")}
          </PendingButton>
          {onClose ? (
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="h-12 rounded-lg"
              onClick={onClose}
            >
              {t("account.cancel")}
            </Button>
          ) : null}
        </div>
      </form>
    </Form>
  )
}
