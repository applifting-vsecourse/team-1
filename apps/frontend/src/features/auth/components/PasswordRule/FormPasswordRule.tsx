import { useFormField } from "@/components/ui/form"

import {
  PasswordRule,
  type PasswordRuleProps,
} from "@/features/auth/components/PasswordRule/PasswordRule"

/**
 * The rule inside a react-hook-form `FormItem`: it takes the field's description id, so
 * `FormControl` links it to the input together with the error message.
 */
export function FormPasswordRule(props: Omit<PasswordRuleProps, "id">) {
  const { formDescriptionId } = useFormField()
  return (
    <PasswordRule
      id={formDescriptionId}
      {...props}
    />
  )
}
