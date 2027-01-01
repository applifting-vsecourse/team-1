import type { ComponentType, ReactNode } from "react"

import { cn } from "@/lib/utils"

export type SettingsTone = "default" | "danger"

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
  tone?: SettingsTone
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
