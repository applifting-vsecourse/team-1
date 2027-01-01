import { useRef, type ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { Plus, Printer } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

import { ApplicationPrintTermDialog } from "@/features/event-overview/components/ApplicationPrintTermDialog"
import { ApplicationViews } from "@/features/event-overview/components/ApplicationViews"
import { type useApplicationPrint } from "@/features/event-overview/hooks/useApplicationPrint"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/**
 * The views of the section with its actions. The selected tab names the section, so its `h2` is
 * only for screen readers (DESIGN.md, event header); the section's one primary action ends the row.
 */
export function ApplicationsHeader({
  eventId,
  heading,
  filters,
  onViewChange,
  actions,
}: {
  eventId: string
  heading: string
  filters: ApplicationsSearch
  onViewChange: (filters: ApplicationsSearch) => void
  /** Absent in a view that shows no list. */
  actions?: {
    spreadsheet: { button: ReactNode; menuItem: ReactNode }
    print: ReturnType<typeof useApplicationPrint>
    canPrint: boolean
  }
}) {
  const { t } = useTranslation("eventOverview")
  const printActionRef = useRef<HTMLButtonElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const printActionLabel = t(
    actions?.print.isPreparing ? "printChecklist.preparing" : "printChecklist.action",
  )
  return (
    <div
      ref={actionsRef}
      className="flex flex-col gap-3 lg:flex-row lg:items-center"
    >
      <h2 className="sr-only">{heading}</h2>
      <ApplicationViews
        eventId={eventId}
        filters={filters}
        onChange={onViewChange}
      />
      {actions ? (
        <SectionActions
          primary={
            <Button
              asChild
              size="lg"
            >
              <Link
                to={ROUTES.organizer.newApplication}
                params={{ eventId }}
              >
                <Plus className="size-4" />
                {t("manual.add")}
              </Link>
            </Button>
          }
          secondary={
            <>
              {actions.spreadsheet.button}
              {actions.canPrint ? (
                <Button
                  variant="outline"
                  size="lg"
                  ref={printActionRef}
                  aria-disabled={actions.print.isPreparing}
                  onClick={actions.print.start}
                >
                  <Printer aria-hidden />
                  {printActionLabel}
                </Button>
              ) : null}
            </>
          }
          menu={
            <>
              {actions.spreadsheet.menuItem}
              {actions.canPrint ? (
                <DropdownMenuItem
                  className={sectionMenuItemClassName}
                  disabled={actions.print.isPreparing}
                  onSelect={actions.print.start}
                >
                  {printActionLabel}
                </DropdownMenuItem>
              ) : null}
            </>
          }
        />
      ) : null}
      {actions?.print.isChoosingTerm && (
        <ApplicationPrintTermDialog
          terms={actions.print.terms}
          onClose={() => actions.print.setIsChoosingTerm(false)}
          onSelect={actions.print.printTerm}
          onCloseAutoFocus={(event) => {
            const desktopAction = printActionRef.current
            const action = desktopAction?.getClientRects().length
              ? desktopAction
              : actionsRef.current?.querySelector<HTMLButtonElement>(
                  '[data-slot="dropdown-menu-trigger"]',
                )
            if (action) {
              event.preventDefault()
              action.focus()
            }
          }}
        />
      )}
    </div>
  )
}
