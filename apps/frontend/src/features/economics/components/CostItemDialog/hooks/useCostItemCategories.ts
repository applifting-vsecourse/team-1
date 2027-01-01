import { useEffect } from "react"
import { useQuery } from "@tanstack/react-query"
import { useWatch, type UseFormReturn } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { currentLanguage } from "@/i18n"

import { costCategoriesQueryOptions, type ListedCostItem } from "@/features/economics/api/costs"
import type { CostItemValues } from "@/features/economics/components/CostItemDialog/lib/cost-item-form"

/** The categories to choose from; a chosen one that disappears is cleared and asked for again. */
export function useCostItemCategories(
  eventId: string,
  item: ListedCostItem | undefined,
  form: UseFormReturn<CostItemValues>,
) {
  const { t } = useTranslation("economics")
  const categories = useQuery(costCategoriesQueryOptions(eventId, currentLanguage()))
  // The chosen category of an edited item is an option before the list of categories arrives.
  const options =
    categories.data ?? (item ? [{ id: item.categoryId, name: item.categoryName }] : [])
  const categoryId = useWatch({ control: form.control, name: "categoryId" })
  // A chosen category gone from the reloaded list has to be chosen again.
  const isCategoryGone =
    categoryId !== "" && categories.data?.every(({ id }) => id !== categoryId) === true
  const { setValue, setError } = form
  const categoryRequired = t("dialog.categoryRequired")
  useEffect(() => {
    if (!isCategoryGone) return
    setValue("categoryId", "")
    setError("categoryId", { message: categoryRequired })
  }, [isCategoryGone, setValue, setError, categoryRequired])
  return options
}
