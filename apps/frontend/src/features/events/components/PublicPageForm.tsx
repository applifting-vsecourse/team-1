import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useBlocker } from "@tanstack/react-router"
import { ArrowRight, Globe } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { DiscardChangesDialog } from "@/components/molecules/DiscardChangesDialog"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SETTINGS_CARD_CLASS, SettingsCardHeader } from "@/components/molecules/SettingsCard"
import { UploadField } from "@/components/molecules/UploadField"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  deleteEventPhoto,
  EVENT_PHOTO,
  eventPhotoQueryOptions,
  savePublicPage,
  uploadEventPhoto,
  type OrganizerEvent,
  type PublicPageInput,
} from "@/features/events/api/events"
import { PublicPageTerms } from "@/features/events/components/PublicPageTerms"
import {
  validatePublicPage,
  type PublicPageError,
  type PublicPageField,
} from "@/features/events/lib/public-page"

const SECTION = "public-page"

const MAX_EMAIL_LENGTH = 200

const offeredOrganizationEmail = (email: string | null): string =>
  email && email.length <= MAX_EMAIL_LENGTH ? email : ""

const valuesOf = (event: OrganizerEvent): PublicPageInput => ({
  name: event.name,
  description: event.description ?? "",
  location: event.location ?? "",
  contactEmail: event.contactEmail ?? "",
  contactPhone: event.contactPhone ?? "",
  publishedInCatalog: event.publishedInCatalog,
})

const isSame = (a: PublicPageInput, b: PublicPageInput): boolean =>
  (Object.keys(a) as (keyof PublicPageInput)[]).every((key) => a[key] === b[key])

const isAcceptedType = (file: File): boolean =>
  (EVENT_PHOTO.types as readonly string[]).includes(file.type)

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
  const queryClient = useQueryClient()
  const [openSection, setOpenSection] = useState("")
  const [values, setValues] = useState<PublicPageInput>(() => valuesOf(event))
  // What `values` started from and is compared with. The save sets it from its own response, not
  // from the refetched event, which arrives later and would leave the form dirty until then.
  const [baseline, setBaseline] = useState<PublicPageInput>(values)
  const [seen, setSeen] = useState(baseline)
  // The event changed while something was typed here, and that change is not taken over yet.
  const [isBehind, setIsBehind] = useState(false)
  const eventValues = valuesOf(event)
  // The event changed (edited elsewhere, refetched): take it over once nothing is typed here, which
  // is never overwritten. Set during render so `values` never lags behind the baseline.
  if (!isSame(eventValues, seen)) {
    setSeen(eventValues)
    setIsBehind(true)
  } else if (isBehind && isSame(values, baseline)) {
    setValues(eventValues)
    setBaseline(eventValues)
    setIsBehind(false)
  }
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [uploadFraction, setUploadFraction] = useState<number | undefined>(undefined)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const { data: photo } = useQuery(eventPhotoQueryOptions(event.id, event.photoFileName !== null))
  const photoUrl = event.photoFileName ? (photo ?? null) : null
  // The catalog lists a published event only while its registration works.
  const isListed = event.publishedInCatalog && event.applicationsOpen

  const publicationReason = event.publishedInCatalog
    ? "publicPage.catalogAwaitingRegistration"
    : event.applicationsOpen
      ? "publicPage.catalogDirectApplication"
      : "publicPage.catalogUnpublished"
  // Started terms outrank every other reason (D-284).
  const catalogReason = event.allTermsStarted ? "publicPage.allTermsStarted" : publicationReason

  // Errors show after the first try to save and then follow the fields as they are fixed.
  const errors = hasSubmitted ? validatePublicPage(values) : {}

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
      queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
    ])

  const save = useMutation({
    mutationFn: () =>
      savePublicPage(
        event.id,
        Object.fromEntries(
          (Object.keys(values) as (keyof PublicPageInput)[])
            .filter((key) => values[key] !== baseline[key])
            .map((key) => [key, values[key]]),
        ),
      ),
    onSuccess: async (saved) => {
      // Started terms outrank every other reason the event is not in the catalog (D-284).
      if (saved.allTermsStarted) {
        notify.success(t("publicPage.saved"), t("publicPage.allTermsStarted"))
      } else if (saved.publishedInCatalog && saved.applicationsOpen) {
        notify.success(t("publicPage.saved"), t("publicPage.savedPublished"))
      } else {
        notify.success(t("publicPage.saved"))
      }
      setValues(valuesOf(saved))
      setBaseline(valuesOf(saved))
      // The save is newer than anything that arrived while typing.
      setIsBehind(false)
      setHasSubmitted(false)
      setOpenSection("")
      await refresh()
    },
  })
  const upload = useMutation({
    mutationFn: (file: File) => uploadEventPhoto(event.id, file, setUploadFraction),
    onMutate: () => setUploadFraction(undefined),
    onSuccess: async () => {
      setPhotoError(null)
      notify.success(t("publicPage.upload.doneTitle"))
      await refresh()
    },
    onError: (error) => setPhotoError(error.message),
  })

  const remove = useMutation({
    mutationFn: () => deleteEventPhoto(event.id),
    onSuccess: async () => {
      setPhotoError(null)
      notify.success(t("publicPage.upload.removed"))
      await refresh()
    },
    onError: (error) => setPhotoError(error.message),
  })

  const change = (patch: Partial<PublicPageInput>) =>
    setValues((current) => ({ ...current, ...patch }))

  const emailSuggestion =
    event.contactEmail === null
      ? offeredOrganizationEmail(event.organizationContactEmail)
      : undefined
  const shouldShowEmailHint = Boolean(emailSuggestion) && !values.contactEmail

  const field = (name: PublicPageField, id: string, hintId?: string) => ({
    id,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby":
      [errors[name] && `${id}-error`, hintId].filter(Boolean).join(" ") || undefined,
  })
  const fieldError = (name: PublicPageField, id: string) => (
    <FieldError
      id={`${id}-error`}
      error={errors[name]}
    />
  )

  const isDirty = !isSame(values, baseline)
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
        <AccordionTrigger
          aria-label={t("publicPage.title")}
          aria-describedby={
            isListed ? "public-page-summary" : "public-page-summary public-page-catalog-reason"
          }
          className="gap-3 hover:no-underline sm:py-6 [&>svg]:size-5"
        >
          <SettingsCardHeader
            as="span"
            icon={Globe}
            title={t("publicPage.title")}
            description={t("publicPage.sectionDescription")}
            descriptionId="public-page-summary"
            aside={
              <Badge
                variant={isListed ? "success" : "default"}
                className={isListed ? undefined : "bg-wash"}
              >
                {t(isListed ? "publicPage.listed" : "publicPage.notListed")}
              </Badge>
            }
          >
            {!isListed ? (
              <span
                id="public-page-catalog-reason"
                className="text-sm font-medium text-foreground"
              >
                {t(catalogReason)}
              </span>
            ) : null}
          </SettingsCardHeader>
        </AccordionTrigger>
        {/* The padding keeps the focus ring of the fields from being cut off by the collapsing box. */}
        <AccordionContent className="px-1 pt-1 pb-4 sm:pb-6">
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              setHasSubmitted(true)
              if (Object.keys(validatePublicPage(values)).length === 0) save.mutate()
            }}
          >
            <section className="flex flex-col gap-4">
              <h4 className="text-base font-semibold tracking-tight">
                {t("publicPage.contentTitle")}
              </h4>
              <div className="flex flex-col gap-2">
                <Label htmlFor="public-page-name">{t("publicPage.name")}</Label>
                <Input
                  {...field("name", "public-page-name")}
                  value={values.name}
                  maxLength={200}
                  onChange={(e) => change({ name: e.target.value })}
                />
                {fieldError("name", "public-page-name")}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="public-page-description">{t("publicPage.description")}</Label>
                <Textarea
                  {...field("description", "public-page-description")}
                  value={values.description}
                  maxLength={5000}
                  onChange={(e) => change({ description: e.target.value })}
                />
                {fieldError("description", "public-page-description")}
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="public-page-location">{t("publicPage.location")}</Label>
                <Input
                  {...field("location", "public-page-location")}
                  value={values.location}
                  maxLength={200}
                  onChange={(e) => change({ location: e.target.value })}
                />
                {fieldError("location", "public-page-location")}
              </div>
            </section>

            <section className="flex flex-col gap-4 border-t border-border pt-6">
              <h4 className="text-base font-semibold tracking-tight">
                {t("publicPage.photoTitle")}
              </h4>
              <UploadField
                title={t(
                  event.photoFileName
                    ? "publicPage.upload.doneTitle"
                    : "publicPage.upload.idleTitle",
                )}
                description={event.photoFileName ?? t("publicPage.upload.hint")}
                buttonLabel={t("publicPage.upload.button")}
                note={t("publicPage.upload.limit")}
                removeLabel={event.photoFileName ? t("publicPage.upload.remove") : undefined}
                onRemove={event.photoFileName ? () => remove.mutate() : undefined}
                previewUrl={photoUrl}
                uploadLabel={upload.isPending ? t("publicPage.upload.uploading") : undefined}
                uploadFraction={uploadFraction}
                error={photoError}
                accept={EVENT_PHOTO.types.join(",")}
                isDisabled={upload.isPending || remove.isPending}
                onSelect={(file) => {
                  if (!isAcceptedType(file)) {
                    setPhotoError(t("publicPage.upload.invalidType"))
                  } else if (file.size > EVENT_PHOTO.maxBytes) {
                    setPhotoError(t("publicPage.upload.tooLarge"))
                  } else {
                    upload.mutate(file)
                  }
                }}
              />
            </section>

            <section className="flex flex-col gap-4 border-t border-border pt-6">
              <h4 className="text-base font-semibold tracking-tight">
                {t("publicPage.contactTitle")}
              </h4>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="public-page-email">{t("publicPage.contactEmail")}</Label>
                  <Input
                    {...field(
                      "contactEmail",
                      "public-page-email",
                      shouldShowEmailHint ? "public-page-email-hint" : undefined,
                    )}
                    type="email"
                    value={values.contactEmail}
                    placeholder={emailSuggestion}
                    maxLength={MAX_EMAIL_LENGTH}
                    onChange={(e) => change({ contactEmail: e.target.value })}
                  />
                  {shouldShowEmailHint && (
                    <p
                      id="public-page-email-hint"
                      className="text-sm text-muted-foreground"
                    >
                      {t("publicPage.contactEmailHint")}
                    </p>
                  )}
                  {fieldError("contactEmail", "public-page-email")}
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="public-page-phone">{t("publicPage.contactPhone")}</Label>
                  <Input
                    {...field("contactPhone", "public-page-phone")}
                    type="tel"
                    inputMode="tel"
                    value={values.contactPhone}
                    maxLength={50}
                    onChange={(e) => change({ contactPhone: e.target.value })}
                  />
                  {fieldError("contactPhone", "public-page-phone")}
                </div>
              </div>
            </section>

            <section className="grid items-center gap-3 border-t border-border pt-6 sm:grid-cols-[minmax(0,1fr)_auto]">
              <h4 className="text-base font-semibold tracking-tight">
                {t("publicPage.termsTitle")}
              </h4>
              <PublicPageTerms eventId={event.id} />
              <Button
                asChild
                variant="link"
                className="w-fit px-0 text-link underline sm:col-start-2 sm:row-start-1"
              >
                <Link
                  to={ROUTES.organizer.eventTerms}
                  params={{ eventId: event.id }}
                >
                  {t("publicPage.editTerms")}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4"
                  />
                </Link>
              </Button>
            </section>

            <section className="flex flex-col gap-4 border-t border-border pt-6">
              <h4 className="text-base font-semibold tracking-tight">
                {t("publicPage.catalogTitle")}
              </h4>
              <div className="flex items-center gap-3">
                <Checkbox
                  id="public-page-published"
                  checked={values.publishedInCatalog}
                  onCheckedChange={(checked) => change({ publishedInCatalog: checked === true })}
                />
                <Label htmlFor="public-page-published">{t("publicPage.publish")}</Label>
              </div>
              <p className="text-sm text-muted-foreground">
                {values.publishedInCatalog || !event.applicationsOpen
                  ? t("publicPage.publishHint")
                  : t("publicPage.directLinkHint")}
              </p>
            </section>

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
                onClick={() => {
                  // The event as it is now, not the baseline, which is older when it changed while typing.
                  setValues(eventValues)
                  setBaseline(eventValues)
                  setHasSubmitted(false)
                  setPhotoError(null)
                  save.reset()
                  setOpenSection("")
                }}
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

function FieldError({ id, error }: { id: string; error: PublicPageError | undefined }) {
  const { t } = useTranslation(["events", "common"])
  if (!error) return null
  return (
    <p
      id={id}
      className="text-sm text-destructive"
    >
      {t(`publicPage.errors.${error}`)}
    </p>
  )
}
