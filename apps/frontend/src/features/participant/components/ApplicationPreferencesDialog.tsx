import type { ReactNode } from "react"
import { useNavigate } from "@tanstack/react-router"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"

// #764 reuses the transport dialog pattern over the application detail for both preferences forms.
// Figma: Design system v2 · #402 / Výběr způsobu dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-39327 (360 px: https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-39416)
export function ApplicationPreferencesDialog({
  applicationId,
  editor,
  title,
  isSaving,
  children,
}: {
  applicationId: string
  editor: "meals" | "health"
  title: string
  isSaving: boolean
  children: (close: () => Promise<void>) => ReactNode
}) {
  const navigate = useNavigate()

  const close = async () => {
    await navigate({ to: ROUTES.participant.application, params: { applicationId }, replace: true })
    requestAnimationFrame(() => {
      const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"))
      const linkTo = (route: string) => {
        const href = route.replace("$applicationId", encodeURIComponent(applicationId))
        return links.find((link) => link.pathname === href)
      }
      const own = editor === "meals" ? linkTo(ROUTES.participant.applicationMeals) : undefined
      // Meals that can no longer be changed have no link on the detail: their dialog was reached
      // from the health one, whose link is there.
      const opener = own ?? linkTo(ROUTES.participant.applicationHealth)
      opener?.focus()
    })
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isSaving) void close()
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="gap-4 sm:max-w-180"
        // A tap beside the dialog would throw away the text being typed.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <Seo title={title} />
        <DialogTitle>{title}</DialogTitle>
        {children(close)}
      </DialogContent>
    </Dialog>
  )
}
