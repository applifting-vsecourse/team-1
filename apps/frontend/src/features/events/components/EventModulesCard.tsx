import { useRef } from "react"
import { Blocks, ExternalLink } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventModuleList } from "@/features/events/components/EventModuleList"
import { EventModulesConfirmation } from "@/features/events/components/EventModulesConfirmation"
import { useEventModulesForm } from "@/features/events/hooks/useEventModulesForm"

/**
 * The first card of the event settings: which paid modules the event has. Any module can be
 * switched on; once the event has an application the ones that are on stay on. The organization's
 * free first event of an organization created since the offer began has them all for good.
 */
// Figma (Design system v2): Moduly akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-105002 (360 px: 28384-105340)
// Figma (Design system v2): #1144 / Nastavení akce · Moduly akce · akce zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-273208 (360 px: node-id=28351-273280)
// Figma (Design system v2): #1144 / Nastavení akce · Moduly akce · další akce (placená) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-273349 (360 px: node-id=28351-273421)
export function EventModulesCard({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation(["events", "common"])
  const saveButton = useRef<HTMLButtonElement>(null)
  const form = useEventModulesForm(event)

  return (
    <SettingsCard
      icon={Blocks}
      title={t("modules.title")}
      aside={
        event.isFree ? (
          <Badge
            variant="neutral"
            className="ml-auto"
          >
            {t("fee.free")}
          </Badge>
        ) : null
      }
    >
      <div className="flex flex-col items-start gap-1">
        <p className="text-sm text-muted-foreground">
          {event.isFree ? t("modules.freeIntro") : t("modules.description")}
        </p>
        <a
          className="inline-flex items-center gap-2 p-1 text-link underline"
          href={ROUTES.pricing}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t("pricing", { ns: "common" })}
          <ExternalLink
            aria-hidden
            className="size-5"
          />
        </a>
      </div>
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          form.submit()
        }}
      >
        <EventModuleList
          idPrefix={`settings-modules-${event.id}`}
          value={form.draft}
          onChange={form.setDraft}
          lockedOn={event.modulesLocked && !form.isBilled ? event.modules : undefined}
          isDisabled={form.isFrozen || form.save.isPending}
          isFree={form.isFreeLocked}
        />
        <p className="mt-auto text-sm text-muted-foreground">
          {t("modules.vatNote")}
          {form.isBilled
            ? ` ${t("modules.billedNote")}`
            : event.isFree
              ? null
              : ` ${event.modulesLocked ? t("modules.lockedNote") : t("modules.creationNote")}`}
        </p>
        {form.save.isError && !form.isConfirming ? (
          <ErrorState
            title={t("modules.saveFailed")}
            error={form.save.error}
          />
        ) : null}
        {form.isFrozen ? null : (
          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <PendingButton
              ref={saveButton}
              isPending={form.save.isPending}
              type="submit"
              size="lg"
              className="sm:flex-1"
              disabled={!form.isChanged}
            >
              {t("modules.save")}
            </PendingButton>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="sm:flex-1"
              disabled={form.save.isPending || !form.isChanged}
              onClick={form.discard}
            >
              {t("modules.discard")}
            </Button>
          </div>
        )}
      </form>
      {form.isConfirming && form.newModules.length > 0 ? (
        <EventModulesConfirmation
          modules={form.newModules}
          modulesLocked={event.modulesLocked}
          preview={form.preview.data}
          previewError={form.preview.error}
          saveError={form.save.error}
          isPending={form.save.isPending}
          onRetryPreview={() => void form.preview.refetch()}
          onConfirm={() => form.save.mutate()}
          onClose={form.cancelConfirmation}
          onRestoreFocus={() => saveButton.current?.focus()}
        />
      ) : null}
    </SettingsCard>
  )
}
