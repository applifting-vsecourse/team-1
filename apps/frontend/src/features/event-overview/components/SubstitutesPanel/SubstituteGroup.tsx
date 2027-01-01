import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useApplicationListLink } from "@/lib/application-detail-link"
import { formatDateTime } from "@/lib/date"

import type { Substitute } from "@/features/event-overview/api/substitutes"
import { ConfirmSubstituteButton } from "@/features/event-overview/components/SubstitutesPanel/ConfirmSubstituteButton"
import { SubstitutePerson } from "@/features/event-overview/components/SubstitutesPanel/SubstitutePerson"
import { SubstituteTermStatus } from "@/features/event-overview/components/SubstitutesPanel/SubstituteTermStatus"
import { substituteName } from "@/features/event-overview/lib/substitutes"

/** One queue of substitutes: a table on desktop, a list on mobile, in order of receipt. */
export function SubstituteGroup({
  eventId,
  title,
  freeBeds,
  items,
  range,
  onChoose,
}: {
  eventId: string
  title: string
  freeBeds: string
  items: Substitute[]
  range: string
  onChoose: (item: Substitute) => void
}) {
  const { t } = useTranslation("eventOverview")
  const detailLink = useApplicationListLink(eventId, "substitutes", "terms")
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h3 className="text-base font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">
            {range} · {freeBeds}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">{t("applications.sortQueue")}</p>
      </div>
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-card">
              {(["participant", "terms", "submitted", "actions"] as const).map((key) => (
                <TableHead
                  key={key}
                  className={key === "actions" ? "text-right" : undefined}
                >
                  {t(`applications.${key}`)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow
                key={item.applicationId}
                className="relative h-16 focus-within:bg-muted"
              >
                <TableCell>
                  <Link
                    {...detailLink(item.applicationId)}
                    className="font-medium underline after:absolute after:inset-0"
                  >
                    {substituteName(item)}
                  </Link>
                  <SubstitutePerson item={item} />
                </TableCell>
                <TableCell>
                  <SubstituteTermStatus
                    item={item}
                    range={range}
                  />
                </TableCell>
                <TableCell>{formatDateTime(item.submittedAt)}</TableCell>
                <TableCell className="text-right">
                  <ConfirmSubstituteButton
                    item={item}
                    onChoose={onChoose}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul className="divide-y text-sm md:hidden">
        {items.map((item) => (
          <li
            key={item.applicationId}
            className="relative flex flex-col items-start gap-2 py-3 first:pt-0 last:pb-0"
          >
            <Link
              {...detailLink(item.applicationId)}
              className="font-medium underline after:absolute after:inset-0"
            >
              {substituteName(item)}
            </Link>
            <SubstitutePerson item={item} />
            <SubstituteTermStatus
              item={item}
              range={range}
            />
            <ConfirmSubstituteButton
              item={item}
              onChoose={onChoose}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
