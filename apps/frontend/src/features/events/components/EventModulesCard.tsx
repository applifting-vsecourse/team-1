import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Blocks, ExternalLink } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ALL_MODULES_ON, modulesEqual } from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { setEventModules, type OrganizerEvent } from "@/features/events/api/events"
import { EventModuleList } from "@/features/events/components/EventModuleList"

/**
 * The first card of the event settings: which paid modules the event has. Any module can be
 * switched on; once the event has an application the ones that are on stay on. The organization's
 * free first event has them all for good.
 */
// Figma (Design system v2): Nastavení akce, karta „Moduly akce“ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-190130 (360 px: node-id=28331-190403; bez přihlášek 28331-189669, 360 px 28331-189942)
// Figma (Design system v2): #1144 / Nastavení akce · Moduly akce · akce zdarma · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-273208 (360 px: node-id=28351-273280)
// Figma (Design system v2): #1144 / Nastavení akce · Moduly akce · další akce (placená) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-273349 (360 px: node-id=28351-273421)
export function EventModulesCard({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation(["events", "common"])
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(event.modules)
  // Everything is on and locked: nothing left to change, so no buttons.
  const isFrozen = event.modulesLocked && modulesEqual(event.modules, ALL_MODULES_ON)
  const isChanged = !modulesEqual(draft, event.modules)
  const mutation = useMutation({
    mutationFn: () => setEventModules(event.id, draft),
    onSuccess: async (updated) => {
      setDraft(updated.modules)
      notify.success(t("modules.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })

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
          if (isChanged) mutation.mutate()
        }}
      >
        <EventModuleList
          idPrefix={`settings-modules-${event.id}`}
          value={draft}
          onChange={setDraft}
          lockedOn={event.modulesLocked ? event.modules : undefined}
          isFree={event.isFree}
          isDisabled={mutation.isPending}
        />
        <p className="mt-auto text-sm text-muted-foreground">
          {t("modules.vatNote")}
          {event.isFree
            ? null
            : ` ${event.modulesLocked ? t("modules.lockedNote") : t("modules.creationNote")}`}
        </p>
        {mutation.isError ? (
          <ErrorState
            title={t("modules.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        {isFrozen ? null : (
          <div className="flex flex-col gap-3 sm:flex-row-reverse">
            <PendingButton
              isPending={mutation.isPending}
              type="submit"
              size="lg"
              className="sm:flex-1"
              disabled={!isChanged}
            >
              {t("modules.save")}
            </PendingButton>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              className="sm:flex-1"
              disabled={mutation.isPending || !isChanged}
              onClick={() => {
                setDraft(event.modules)
                mutation.reset()
              }}
            >
              {t("modules.discard")}
            </Button>
          </div>
        )}
      </form>
    </SettingsCard>
  )
}
