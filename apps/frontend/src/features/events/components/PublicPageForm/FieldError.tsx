import { useTranslation } from "react-i18next"

import type { PublicPageError } from "@/features/events/components/PublicPageForm/lib/public-page"

export function FieldError({ id, error }: { id: string; error: PublicPageError | undefined }) {
  const { t } = useTranslation(["events", "common"])
  if (!error) return null
  return (
    <p
      id={id}
      className="text-sm text-destructive"
    >
      {t(`publicPage.errors.${error}`)}
    </p>
  )
}
