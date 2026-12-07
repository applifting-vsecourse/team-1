import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import {
  mealKeys,
  mealOptionsQueryOptions,
  saveMealOptions,
  type MealOption,
} from "@/features/meals/api/meals"

/** Same limit as the API (`MEAL_OPTION_NAME_MAX_LENGTH`). */
const NAME_MAX_LENGTH = 100

/** The meal restrictions an event offers on the application, defined by the organizer. */
// Figma v2: US-64 Upravit varianty stravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20719-62231 (mobile 20719-62373)
// Unlike the frames there is no preview card: the card takes the full width and both buttons share a row.
export function MealOptionsEditor({ eventId }: { eventId: string }) {
  const { t } = useTranslation("meals")
  const { data, isPending, error, refetch } = useQuery(mealOptionsQueryOptions(eventId))

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("options.title")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <OptionsForm
      eventId={eventId}
      options={data}
    />
  )
}

type Row = { key: string; id?: string; name: string }

function OptionsForm({ eventId, options }: { eventId: string; options: MealOption[] }) {
  const { t } = useTranslation("meals")
  const client = useQueryClient()
  const [rows, setRows] = useState<Row[]>(() =>
    options.map((option) => ({ key: option.id, id: option.id, name: option.name })),
  )

  const mutation = useMutation({
    mutationFn: () =>
      saveMealOptions(
        eventId,
        rows.map(({ id, name }) => ({ id, name })),
      ),
    onSuccess: (saved) => {
      client.setQueryData(mealOptionsQueryOptions(eventId).queryKey, saved)
      setRows(saved.map((option) => ({ key: option.id, id: option.id, name: option.name })))
      void client.invalidateQueries({ queryKey: mealKeys.event(eventId) })
      void client.invalidateQueries({ queryKey: participantKeys.applications() })
      notify.success(t("options.saved"))
    },
  })

  const rename = (key: string, name: string) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, name } : row)))

  return (
    <form
      className="min-w-0"
      onSubmit={(event) => {
        event.preventDefault()
        mutation.mutate()
      }}
    >
      <Card className="gap-4 p-4">
        <h2 className="text-lg font-semibold">{t("options.cardTitle")}</h2>
        <p>{t("options.instructions")}</p>
        {rows.map((row, index) => (
          <div
            key={row.key}
            className="grid gap-2"
          >
            <Label htmlFor={`meal-name-${row.key}`}>
              {t("options.nameLabel", { number: index + 1 })}
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id={`meal-name-${row.key}`}
                maxLength={NAME_MAX_LENGTH}
                value={row.name}
                onChange={(event) => rename(row.key, event.target.value)}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                aria-label={t("options.remove", { name: row.name })}
                onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
              >
                <X aria-hidden />
              </Button>
            </div>
          </div>
        ))}
        {mutation.error ? (
          <Alert variant="destructive">
            <AlertDescription>{mutation.error.message}</AlertDescription>
          </Alert>
        ) : null}
        <div className="flex gap-2 sm:justify-end sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-auto min-h-control whitespace-normal max-sm:flex-auto max-sm:px-2 max-sm:has-[>svg]:px-2"
            onClick={() =>
              setRows((current) => [...current, { key: `new-${crypto.randomUUID()}`, name: "" }])
            }
          >
            <Plus aria-hidden />
            {t("options.add")}
          </Button>
          <PendingButton
            isPending={mutation.isPending}
            type="submit"
            size="lg"
            className="h-auto min-h-control whitespace-normal max-sm:flex-auto max-sm:px-2"
          >
            {t("options.save")}
          </PendingButton>
        </div>
      </Card>
    </form>
  )
}
