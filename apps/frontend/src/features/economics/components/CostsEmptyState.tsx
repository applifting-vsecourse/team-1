import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Button } from "@/components/ui/button"

/** No costs yet; `onAdd` is missing where the header already holds the add button. */
export function CostsEmptyState({ onAdd }: { onAdd?: () => void }) {
  const { t } = useTranslation("economics")
  return (
    <EmptyState
      title={t("empty.title")}
      message={t("empty.message")}
      action={
        onAdd ? (
          <Button
            data-cost-add
            size="lg"
            className="h-12 w-full"
            onClick={onAdd}
          >
            <Plus aria-hidden />
            {t("add")}
          </Button>
        ) : undefined
      }
      // The section and the component each have their inset (24 px; vertically 64 + 24 on desktop).
      className="mx-auto w-full max-w-102 px-12 py-12 md:px-6 md:py-22"
    />
  )
}
