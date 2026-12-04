import { useEffect } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { PendingButton } from "@/components/atoms/PendingButton"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * One field for the name of a category: a new one (visible label, primary button), or the row of a
 * renamed one (`isInRow`). Every error, also the server's, stands under the field.
 */
export function CategoryNameForm({
  label,
  submitLabel,
  initialName = "",
  placeholder,
  isInRow = false,
  onNameChange,
  onSubmit,
}: {
  label: string
  submitLabel: string
  initialName?: string
  placeholder?: string
  isInRow?: boolean
  /** Lets the caller keep what was typed over an unmount of the form. */
  onNameChange?: (name: string) => void
  onSubmit: (name: string) => Promise<void>
}) {
  const { t } = useTranslation("errors")
  const form = useForm({
    resolver: zodResolver(
      z.object({ name: z.string().trim().min(1, t("COST_CATEGORY_NAME_REQUIRED")) }),
    ),
    defaultValues: { name: initialName },
  })
  // The pencil that opened the row is gone, so the field takes its focus.
  const { setFocus } = form
  useEffect(() => {
    if (isInRow) setFocus("name")
  }, [isInRow, setFocus])
  const submit = form.handleSubmit(async ({ name }) => {
    try {
      await onSubmit(name)
    } catch (error) {
      form.setError("name", { message: (error as Error).message }, { shouldFocus: true })
      return
    }
    // The initial name of a new category may be a kept draft; it is added now.
    form.reset(isInRow ? undefined : { name: "" })
  })
  const isPending = form.formState.isSubmitting

  return (
    <Form {...form}>
      <form
        noValidate
        className="flex items-start gap-2"
        onSubmit={(event) => {
          void submit(event)
        }}
      >
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem className="min-w-0 flex-1">
              <FormLabel className={cn(isInRow && "sr-only")}>{label}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  onChange={(event) => {
                    field.onChange(event)
                    onNameChange?.(event.target.value)
                  }}
                  readOnly={isPending}
                  autoComplete="off"
                  maxLength={200}
                  placeholder={placeholder}
                  className="h-control py-0"
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <PendingButton
          type="submit"
          variant={isInRow ? "ghost" : "default"}
          size={isInRow ? "default" : "lg"}
          // Beside the field, under its label.
          className={cn("font-semibold", isInRow ? "h-9 px-3" : "mt-6 text-base")}
          isPending={isPending}
        >
          {submitLabel}
        </PendingButton>
      </form>
    </Form>
  )
}
