import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

/** The cards of one application, side by side on a desktop and one under another on a phone. */
export function TermPaymentCards({
  children,
  isSingleColumn = false,
  headingLevel: Heading = "h2",
  shouldStretch = false,
}: {
  children: ReactNode
  isSingleColumn?: boolean
  /** Level of the hidden list heading; `h3` when the cards sit under a section heading. */
  headingLevel?: "h2" | "h3"
  shouldStretch?: boolean
}) {
  const { t } = useTranslation("common")

  return (
    <section className="flex flex-col gap-4">
      <Heading className="sr-only">{t("termPayment.listTitle")}</Heading>
      <div
        className={cn(
          "grid gap-3",
          shouldStretch ? "auto-rows-fr" : "items-start",
          !isSingleColumn && "md:grid-cols-2",
        )}
      >
        {children}
      </div>
    </section>
  )
}
