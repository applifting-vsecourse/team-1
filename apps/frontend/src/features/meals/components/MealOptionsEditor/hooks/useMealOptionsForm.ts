import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import {
  mealKeys,
  mealOptionsQueryOptions,
  saveMealOptions,
  type MealOption,
} from "@/features/meals/api/meals"

type Row = { key: string; id?: string; name: string }

/** The edited rows of the meal options and their saving. */
export function useMealOptionsForm(eventId: string, options: MealOption[]) {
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
  const add = () =>
    setRows((current) => [...current, { key: `new-${crypto.randomUUID()}`, name: "" }])
  const remove = (key: string) => setRows((current) => current.filter((item) => item.key !== key))

  return { rows, rename, add, remove, mutation }
}
