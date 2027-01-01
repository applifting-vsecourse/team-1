import type { ComponentType, ReactNode } from "react"

import { SettingsCardHeader, type SettingsTone } from "@/components/molecules/SettingsCardHeader"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

// Importers outside this folder still take the header from here.
export { SettingsCardHeader } from "@/components/molecules/SettingsCardHeader"

/** Card classes of the event settings, so the collapsible card matches the others. */
export const SETTINGS_CARD_CLASS = "p-4 sm:p-6"

/**
 * Card of one setting on the event settings page: the shared header, then the body
 * (usually a form whose save button sits inside the card).
 */
export function SettingsCard({
  icon,
  title,
  description,
  descriptionId,
  tone = "default",
  aside,
  actions,
  children,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  title: string
  description?: string
  descriptionId?: string
  tone?: SettingsTone
  /** Next to the title, such as a badge. */
  aside?: ReactNode
  /** A compact strip: from `lg` the header sits left and the actions right; below they stack. */
  actions?: ReactNode
  children?: ReactNode
}) {
  return (
    <Card
      className={cn(
        "gap-4",
        SETTINGS_CARD_CLASS,
        tone === "danger" && "border-destructive/40",
        actions && "lg:flex-row lg:items-center lg:justify-between lg:gap-6",
      )}
    >
      <SettingsCardHeader
        icon={icon}
        title={title}
        description={description}
        descriptionId={descriptionId}
        tone={tone}
        aside={aside}
      />
      {actions ? <div className="shrink-0">{actions}</div> : null}
      {children}
    </Card>
  )
}
