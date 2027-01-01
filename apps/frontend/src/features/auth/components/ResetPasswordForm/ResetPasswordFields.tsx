import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { PasswordInput } from "@/components/molecules/PasswordInput"
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"

type ResetPasswordFieldsProps = {
  control: Control<{ password: string; confirmation: string }>
  isDisabled: boolean
}

export function ResetPasswordFields({ control, isDisabled }: ResetPasswordFieldsProps) {
  const { t } = useTranslation("auth")

  return (
    <>
      <FormField
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <FormItem>
            <FormLabel>{t("changePassword.new")}</FormLabel>
            <FormControl>
              <PasswordInput
                autoComplete="new-password"
                placeholder={t("passwordReset.passwordPlaceholder")}
                required
                disabled={isDisabled}
                {...field}
              />
            </FormControl>
            {fieldState.invalid ? (
              <FormMessage />
            ) : (
              <FormDescription>{t("passwordReset.minLength")}</FormDescription>
            )}
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="confirmation"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("passwordReset.confirmation")}</FormLabel>
            <FormControl>
              <PasswordInput
                autoComplete="new-password"
                placeholder={t("passwordReset.confirmationPlaceholder")}
                required
                disabled={isDisabled}
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
