import type { ReactNode } from "react"
import { Calendar, Users, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { TermPrice } from "@/components/atoms/MoneyAmount"
import { DetailItem } from "@/components/molecules/DetailItem"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Card } from "@/components/ui/card"
import { formatDate } from "@/lib/date"
import { termDates, termName } from "@/lib/term-label"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"
import type { ApplicationFormValues } from "@/features/application-form/lib/application-form-schema"
import { priceOfSelection } from "@/features/application-form/lib/selection-price"

// Figma (Design system v2): Přihláška · Kontrola · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-36851 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-37032
export function ApplicationReviewParticipant({
  person,
  terms,
  editAction,
}: {
  person: ApplicationFormValues["participants"][number]
  terms: PublicTerm[]
  editAction: ReactNode
}) {
  const { t } = useTranslation("applicationForm")
  const selected = terms.filter((term) => person.termIds.includes(term.id))
  const { priceCzk: total } = priceOfSelection(terms, person.termIds)
  const heading = "flex items-center gap-3 font-semibold"
  const icon = "size-8 shrink-0 rounded-md bg-accent p-2 text-primary"
  const block = "flex flex-col gap-3 border-t border-border px-4 py-4 md:px-6"

  return (
    <Card className="min-w-0 gap-0 py-0">
      <div className="flex flex-col items-start gap-2 p-4 md:flex-row md:items-center md:justify-between md:px-6">
        <h2 className="flex min-w-0 items-center gap-3 text-xl font-semibold tracking-tight wrap-anywhere md:text-2xl">
          <Avatar
            aria-hidden
            size="lg"
          >
            <AvatarFallback>
              {`${Array.from(person.firstName)[0] ?? ""}${Array.from(person.lastName)[0] ?? ""}`.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span>
            {person.firstName} {person.lastName}
          </span>
        </h2>
        {editAction}
      </div>
      <section className={block}>
        <h3 className={heading}>
          <Users
            aria-hidden
            className={icon}
          />
          {t("review.participant")}
        </h3>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <DetailItem label={t("review.birthGender")}>
            {formatDate(person.birthDate)} ·{" "}
            {t(person.gender === "FEMALE" ? "form.genderFemale" : "form.genderMale")}
          </DetailItem>
          {person.pronouns?.trim() ? (
            <DetailItem label={t("form.pronouns")}>{person.pronouns.trim()}</DetailItem>
          ) : null}
          {person.individualAccommodation ? (
            <DetailItem label={t("review.accommodation")}>
              {t("review.individual")}
              {person.accommodationRequest.trim() && ` · ${person.accommodationRequest.trim()}`}
            </DetailItem>
          ) : null}
        </div>
      </section>
      <section className={block}>
        <h3 className={heading}>
          <Calendar
            aria-hidden
            className={icon}
          />
          {t("review.terms")}
        </h3>
        <ul className="flex flex-col gap-3">
          {selected.map((term) => (
            <li
              className="flex items-center justify-between gap-3"
              key={term.id}
            >
              <span className="min-w-0 wrap-anywhere">
                <span className="block font-medium">{termDates(term)}</span>
                {termName(term) ? (
                  <span className="block text-sm text-muted-foreground">{termName(term)}</span>
                ) : null}
              </span>
              <TermPrice
                className="shrink-0 tabular-nums"
                amountCzk={term.priceCzk}
              />
            </li>
          ))}
        </ul>
      </section>
      <section className={block}>
        <h3 className={heading}>
          <Wallet
            aria-hidden
            className={icon}
          />
          {t("review.price")}
        </h3>
        <p className="flex items-center justify-between gap-3">
          {t("review.participantTotal")}
          <TermPrice
            className="shrink-0 text-lg font-bold tabular-nums"
            amountCzk={total}
          />
        </p>
      </section>
    </Card>
  )
}
