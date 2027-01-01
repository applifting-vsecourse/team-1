import type { Control } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { PasswordInput } from "@/components/molecules/PasswordInput"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"

import type { ChangePasswordValues } from "@/features/auth/components/AccountPage/hooks/useChangePasswordForm"

export function ChangePasswordFields({ control }: { control: Control<ChangePasswordValues> }) {
  const { t } = useTranslation("auth")

  return (
    <>
      <FormField
        control={control}
        name="currentPassword"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("changePassword.current")}</FormLabel>
            <FormControl>
              <PasswordInput
                autoComplete="current-password"
                className="h-12 rounded-lg text-base md:text-base"
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="newPassword"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("changePassword.new")}</FormLabel>
            <FormControl>
              <PasswordInput
                autoComplete="new-password"
                className="h-12 rounded-lg text-base md:text-base"
                placeholder={t("changePassword.new")}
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
