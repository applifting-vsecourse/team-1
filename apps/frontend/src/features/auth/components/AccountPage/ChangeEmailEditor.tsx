import { useEffect, useRef } from "react"
import { CircleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { SettingsRow } from "@/components/molecules/SettingsRows"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { useChangeEmailEditor } from "@/features/auth/components/AccountPage/hooks/useChangeEmailEditor"
import { PendingEmailChange } from "@/features/auth/components/AccountPage/PendingEmailChange"

// Figma (Design system v2): Nastavení účtu · změna e-mailu · rozbaleno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28355-39628 (360 px: 28355-39812)
export function ChangeEmailEditor({
  user,
  onClose,
  onDirtyChange,
}: {
  user: SessionUser
  onClose: () => void
  onDirtyChange: (isDirty: boolean) => void
}) {
  const { t } = useTranslation(["auth", "common"])
  const { form, pendingEmail, isResent, isPending, errorMessage, submit, edit } =
    useChangeEmailEditor(onDirtyChange)
  const closeRef = useRef<HTMLButtonElement>(null)
  const { setFocus } = form

  useEffect(() => {
    if (pendingEmail) closeRef.current?.focus()
    else setFocus("newEmail")
  }, [pendingEmail, setFocus])

  if (pendingEmail) {
    return (
      <PendingEmailChange
        currentEmail={user.email}
        pendingEmail={pendingEmail}
        isResent={isResent}
        isPending={isPending}
        closeRef={closeRef}
        errorMessage={errorMessage}
        onClose={onClose}
        onResend={() => submit({ newEmail: pendingEmail })}
        onEdit={edit}
      />
    )
  }

  return (
    <SettingsRow
      label={t("account.email")}
      value={user.email}
    >
      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(submit)}
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="newEmail"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("changeEmail.new")}</FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    readOnly={isPending}
                    {...field}
                    onChange={(event) => {
                      field.onChange(event)
                      onDirtyChange(event.target.value !== form.formState.defaultValues?.newEmail)
                    }}
                  />
                </FormControl>
                <FormMessage />
                <FormDescription>{t("changeEmail.hint")}</FormDescription>
              </FormItem>
            )}
          />
          {errorMessage ? (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <PendingButton
              type="submit"
              size="lg"
              className="sm:min-w-55"
              isPending={isPending}
            >
              {isPending ? t("state.saving", { ns: "common" }) : t("changeEmail.submit")}
            </PendingButton>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isPending}
              onClick={onClose}
            >
              {t("changeEmail.cancel")}
            </Button>
          </div>
        </form>
      </Form>
    </SettingsRow>
  )
}
