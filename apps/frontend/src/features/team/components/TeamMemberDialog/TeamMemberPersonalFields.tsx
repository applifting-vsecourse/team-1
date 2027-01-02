import type { UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import {
  FIELD_LABEL_CLASS,
  FIELD_MESSAGE_CLASS,
} from "@/features/team/components/TeamMemberDialog/constants"
import { FunctionField } from "@/features/team/components/TeamMemberDialog/FunctionField"
import type { MemberFormValues } from "@/features/team/components/TeamMemberDialog/lib/member-form"
import { TeamGenderField } from "@/features/team/components/TeamMemberDialog/TeamGenderField"

/** Step 1 of the add / edit dialog, in the order Figma draws it. */
export function TeamMemberPersonalFields({
  form,
  isPending,
}: {
  form: UseFormReturn<MemberFormValues>
  isPending: boolean
}) {
  const { t } = useTranslation("team")
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={FIELD_LABEL_CLASS}>{t("form.name")} *</FormLabel>
            <FormControl>
              <Input
                autoComplete="off"
                placeholder={t("form.namePlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            <FormMessage className={FIELD_MESSAGE_CLASS} />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name="function"
        render={({ field }) => (
          <FormItem>
            <FormLabel className={FIELD_LABEL_CLASS}>{t("form.function")} *</FormLabel>
            <FormControl>
              <FunctionField
                placeholder={t("form.functionPlaceholder")}
                disabled={isPending}
                {...field}
              />
            </FormControl>
            {form.formState.errors.function ? (
              <FormMessage className={FIELD_MESSAGE_CLASS} />
            ) : (
              <FormDescription className={FIELD_MESSAGE_CLASS}>
                {t("form.functionHint")}
              </FormDescription>
            )}
          </FormItem>
        )}
      />
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={FIELD_LABEL_CLASS}>{t("form.email")}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  autoComplete="off"
                  placeholder={t("form.emailPlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
              <FormMessage className={FIELD_MESSAGE_CLASS} />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={FIELD_LABEL_CLASS}>{t("form.phone")}</FormLabel>
              <FormControl>
                <Input
                  type="tel"
                  autoComplete="off"
                  placeholder={t("form.phonePlaceholder")}
                  disabled={isPending}
                  {...field}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>
      <TeamGenderField
        form={form}
        isPending={isPending}
      />
    </>
  )
}
