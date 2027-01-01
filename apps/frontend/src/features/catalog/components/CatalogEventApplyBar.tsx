import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { formatTermPrice } from "@/lib/money"

import type { CatalogEventDetail } from "@/features/catalog/api/catalog"
import { ApplyLink } from "@/features/catalog/components/ApplyLink"
import { lowestPrice } from "@/features/catalog/lib/catalog"

/** The price and the way to apply, fixed to the bottom of a phone screen. */
export function CatalogEventApplyBar({ event }: { event: CatalogEventDetail }) {
  const { t } = useTranslation("catalog")
  const price = lowestPrice(event.terms)

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-border bg-card px-4 py-3 md:hidden">
      {price !== null ? (
        <p className="text-base font-semibold whitespace-nowrap text-foreground">
          {event.terms.length > 1 ? `${t("price.from")} ` : null}
          {formatTermPrice(price)}
        </p>
      ) : null}
      <Button
        asChild
        size="lg"
        className="w-55"
      >
        <ApplyLink publicToken={event.publicToken} />
      </Button>
    </div>
  )
}
