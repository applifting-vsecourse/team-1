import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

export type MealsRead = { isMissing: boolean; error: Error | null; retry: () => void }

/** Why an edited member can't be saved yet: their restrictions are still loading, or failed to load. */
export function TeamMealsReadState({ mealsRead }: { mealsRead: MealsRead }) {
  const { t } = useTranslation("team")
  if (!mealsRead.isMissing) return null
  return mealsRead.error ? (
    <ErrorState
      title={t("form.mealsErrorTitle")}
      error={mealsRead.error}
      onRetry={mealsRead.retry}
    />
  ) : (
    <LoadingState />
  )
}
