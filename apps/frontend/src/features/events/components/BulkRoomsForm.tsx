import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"

import type { TermRooms } from "@/features/events/api/rooms"
import { useBulkRoomsForm } from "@/features/events/hooks/useBulkRoomsForm"

export function BulkRoomsForm({
  term,
  onClose,
  onSaved,
  onPendingChange,
}: {
  term: TermRooms
  onClose: () => void
  /** Called after the rooms were created, so the list can refresh. */
  onSaved: () => Promise<void>
  onPendingChange?: (isPending: boolean) => void
}) {
  const { t } = useTranslation("events")
  const {
    form,
    submit,
    error,
    isPending,
    isGendered,
    isPreviewable,
    countFields,
    female,
    male,
    total,
    first,
    range,
    counts,
  } = useBulkRoomsForm({ term, onClose, onSaved, onPendingChange })
  return (
    <Form {...form}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          void submit(e)
        }}
      >
        <fieldset
          disabled={isPending}
          className="flex flex-col gap-4"
        >
          {[
            ...countFields,
            ["capacity", "rooms.bulk.capacity"],
            ["firstNumber", "rooms.bulk.firstNumber"],
          ].map(([name, label]) => (
            <FormField
              key={name}
              control={form.control}
              name={name as keyof z.infer<typeof schema>}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t(label as "rooms.bulk.count")}</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      inputMode="numeric"
                      min={name.startsWith("count") && name !== "count" ? 0 : 1}
                      step={1}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </fieldset>
        {isPreviewable ? (
          <div
            className="flex flex-col gap-1 font-medium"
            aria-live="polite"
          >
            {isGendered ? (
              <>
                {female > 0 ? (
                  <p>
                    {t("rooms.bulk.previewGender", {
                      label: t("rooms.femaleRooms"),
                      ...counts(female),
                      range: range(first, female),
                    })}
                  </p>
                ) : null}
                {male > 0 ? (
                  <p>
                    {t("rooms.bulk.previewGender", {
                      label: t("rooms.maleRooms"),
                      ...counts(male),
                      range: range(first + female, male),
                    })}
                  </p>
                ) : null}
                <p>{t("rooms.bulk.previewTotal", counts(total))}</p>
              </>
            ) : (
              <p>
                {t("rooms.bulk.previewShared", {
                  ...counts(total),
                  range: range(first, total),
                })}
              </p>
            )}
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">{t("rooms.required")}</p>
        {error ? (
          <ErrorState
            title={t("rooms.saveFailed")}
            error={error}
          />
        ) : null}
        <DialogFooter className="gap-4">
          <DialogClose asChild>
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={isPending}
            >
              {t("rooms.close")}
            </Button>
          </DialogClose>
          <PendingButton
            isPending={isPending}
            type="submit"
            size="lg"
          >
            {t("rooms.bulk.submit")}
          </PendingButton>
        </DialogFooter>
      </form>
    </Form>
  )
}
