import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

/**
 * One collapsible section of the summary: open by default, collapsed per view only. In print it is
 * always open and has no chevron (the closed content is hidden by a class, so print can undo it).
 */
export function KitchenSection({
  title,
  count,
  className,
  isSensitive = false,
  children,
}: {
  title: string
  count?: number
  className?: string
  /** Names restrictions: left out of a print that was not recorded. */
  isSensitive?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation("meals")

  return (
    <Card
      data-sensitive={isSensitive ? "" : undefined}
      className={cn(
        "gap-0 p-0 [&_[data-slot=accordion-content][data-state=closed]]:hidden print:[&_[data-slot=accordion-content][data-state=closed]]:block print:[&_[data-slot=accordion-trigger]>svg]:hidden [&:has([data-slot=accordion-content][data-state=closed])]:self-start print:[&:has([data-slot=accordion-content][data-state=closed])]:self-stretch",
        className,
      )}
    >
      <Accordion
        type="multiple"
        defaultValue={["section"]}
      >
        <AccordionItem
          value="section"
          className="border-b-0"
        >
          <AccordionTrigger className="min-h-control items-center px-4 text-lg font-semibold hover:no-underline [&>svg]:size-5 [&>svg]:translate-y-0 [&>svg]:text-foreground">
            {count === undefined ? title : t("kitchen.sectionTitle", { title, count })}
          </AccordionTrigger>
          <AccordionContent
            className="flex flex-col gap-4 px-4 text-base"
            forceMount
          >
            {children}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
