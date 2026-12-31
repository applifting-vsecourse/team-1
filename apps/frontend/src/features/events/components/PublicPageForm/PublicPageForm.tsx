import { Link, useBlocker } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { DiscardChangesDialog } from "@/components/molecules/DiscardChangesDialog"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SETTINGS_CARD_CLASS } from "@/components/molecules/SettingsCard"
import { Accordion, AccordionContent, AccordionItem } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"

import type { OrganizerEvent } from "@/features/events/api/events"
import { usePublicPageForm } from "@/features/events/components/PublicPageForm/hooks/usePublicPageForm"

import { CatalogSection } from "./CatalogSection"
import { ContactSection } from "./ContactSection"
import { ContentSection } from "./ContentSection"
import { PhotoSection } from "./PhotoSection"
import { PublicPageTrigger } from "./PublicPageTrigger"
import { TermsSection } from "./TermsSection"

const SECTION = "public-page"

/**
 * What the public page of an event shows, the one source of the event web and the catalog.
 * A section of the event settings, closed until opened. The photo is sent as soon as it
 * is chosen; the rest is saved with the button, which closes the section again.
 */
// Figma (Design system v2): #916 / Nastavení · Veřejné údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-15545 (mobile 28040-15956); rozbalené 28064-22075 (mobile 28064-22616)
// Figma v2: US-122 Úprava · katalog vypnutý · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=19395-33879; uloženo · katalog zapnutý 19395-34774; chyba fotografie 19395-35250
// Figma (Design system v2): Veřejné údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-37761 (360 px: 28354-38048)
// Figma: #911 Veřejné údaje akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28039-12872
// Figma (Design system v2): Nastavení akce · Veřejné údaje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-98307 (360 px: 28384-98796)
export function PublicPageForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation(["events", "common"])
  const {
    openSection,
    setOpenSection,
    values,
    errors,
    isDirty,
    change,
    photo,
    save,
    submit,
    cancel,
  } = usePublicPageForm(event)
  // A search or hash change keeps the form mounted, so only leaving the page asks.
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname,
    disabled: !isDirty,
    withResolver: true,
  })

  return (
    <Accordion
      type="single"
      collapsible
      value={openSection}
      onValueChange={setOpenSection}
    >
      <AccordionItem
        value={SECTION}
        className={`rounded-lg border border-border-strong bg-card text-card-foreground last:border-b nested:border-border ${SETTINGS_CARD_CLASS} py-0 sm:py-0`}
      >
        <PublicPageTrigger event={event} />
        {/* The padding keeps the focus ring of the fields from being cut off by the collapsing box. */}
        <AccordionContent className="px-1 pt-1 pb-4 sm:pb-6">
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(submitEvent) => {
              submitEvent.preventDefault()
              submit()
            }}
          >
            <ContentSection
              values={values}
              errors={errors}
              onChange={change}
            />
            <PhotoSection
              fileName={event.photoFileName}
              photo={photo}
            />
            <ContactSection
              values={values}
              errors={errors}
              onChange={change}
            />
            <TermsSection eventId={event.id} />
            <CatalogSection
              isPublished={values.publishedInCatalog}
              isRegistrationOpen={event.applicationsOpen}
              onChange={(isPublished) => change({ publishedInCatalog: isPublished })}
            />
            {event.applicationsOpen ? (
              <div>
                <Button
                  asChild
                  variant="outline"
                >
                  <Link
                    to={ROUTES.event}
                    params={{ publicToken: event.publicToken }}
                    target="_blank"
                    rel="noopener"
                  >
                    {t("publicPage.preview")}
                  </Link>
                </Button>
              </div>
            ) : null}
            {save.isError ? (
              <ErrorState
                title={t("publicPage.saveFailed")}
                error={save.error}
              />
            ) : null}

            <div className="flex flex-col gap-3 md:flex-row-reverse">
              <PendingButton
                type="submit"
                size="lg"
                className="md:flex-1"
                isPending={save.isPending}
              >
                {save.isPending ? t("state.saving", { ns: "common" }) : t("publicPage.save")}
              </PendingButton>
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="md:flex-1"
                onClick={cancel}
              >
                {t("publicPage.cancel")}
              </Button>
            </div>
          </form>
        </AccordionContent>
      </AccordionItem>
      {blocker.status === "blocked" ? (
        <DiscardChangesDialog
          onKeepEditing={blocker.reset}
          onDiscard={blocker.proceed}
        />
      ) : null}
    </Accordion>
  )
}
