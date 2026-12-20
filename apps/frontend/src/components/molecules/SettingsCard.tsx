import type { ComponentType, ReactNode } from "react"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

type Tone = "default" | "danger"

/**
 * Header of one setting: an icon in a tinted rounded square (the accent token, destructive for a
 * danger zone), the title and a one-line description. Shared by every card of the event settings,
 * also by the collapsible one, whose trigger renders the title as a `span` (the accordion already
 * wraps the trigger in a heading).
 */
export function SettingsCardHeader({
  icon: Icon,
  title,
  description,
  descriptionId,
  tone = "default",
  as: Title = "h3",
  aside,
  children,
}: {
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>
  title: string
  description?: string
  descriptionId?: string
  tone?: Tone
  as?: "h3" | "span"
  aside?: ReactNode
  children?: ReactNode
}) {
  // An accordion trigger is a button and can only contain phrasing content.
  const Layout = Title === "span" ? "span" : "div"
  const Description = Title === "span" ? "span" : "p"
  return (
    <Layout className="flex min-w-0 flex-1 items-start gap-3">
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          tone === "danger"
            ? "bg-destructive/10 text-destructive"
            : "bg-accent text-accent-foreground",
        )}
      >
        <Icon
          className="size-5"
          aria-hidden={true}
        />
      </span>
      <Layout className="flex min-w-0 flex-1 flex-col gap-1">
        <Layout className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:justify-between">
          <Title
            className={cn(
              "block text-lg font-semibold tracking-tight",
              tone === "danger" && "text-destructive",
            )}
          >
            {title}
          </Title>
          {aside}
        </Layout>
        {description ? (
          <Description
            id={descriptionId}
            className="text-sm font-normal text-muted-foreground"
          >
            {description}
          </Description>
        ) : null}
        {children}
      </Layout>
    </Layout>
  )
}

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
  tone?: Tone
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
