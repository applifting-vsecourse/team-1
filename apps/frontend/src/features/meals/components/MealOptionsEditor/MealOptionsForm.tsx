import { Plus, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

import type { MealOption } from "@/features/meals/api/meals"
import { useMealOptionsForm } from "@/features/meals/components/MealOptionsEditor/hooks/useMealOptionsForm"

/** Same limit as the API (`MEAL_OPTION_NAME_MAX_LENGTH`). */
const NAME_MAX_LENGTH = 100

export function MealOptionsForm({ eventId, options }: { eventId: string; options: MealOption[] }) {
  const { t } = useTranslation("meals")
  const { rows, rename, add, remove, mutation } = useMealOptionsForm(eventId, options)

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
                size="icon-sm"
                aria-label={t("options.remove", { name: row.name })}
                onClick={() => remove(row.key)}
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
            onClick={add}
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
