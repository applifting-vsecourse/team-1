import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import type { TermChangePreview } from "@/features/event-overview/api/termChange"

// Figma (Design system v2): Dopad změny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28357-40584
export function TermChangeImpact({
  added,
  removed,
  originalPrice,
}: {
  added: TermChangePreview["added"][number]
  removed: TermChangePreview["removed"][number]
  originalPrice: number
}) {
  const { t } = useTranslation("eventOverview")
  const figures = [
    { key: "price", original: originalPrice, next: added.priceCzk },
    { key: "paid", original: removed.paidCzk, next: added.paidCzk },
    { key: "toPay", original: 0, next: added.toPayCzk },
    {
      key: "overpayment",
      original: removed.overpaymentCzk,
      next: added.overpaymentCzk,
    },
  ] as const

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold">{t("termChange.impact.title")}</h3>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-card">
            <TableHead>
              <span className="sr-only">{t("termChange.impact.title")}</span>
            </TableHead>
            <TableHead
              scope="col"
              className="w-1/3 text-right whitespace-normal"
            >
              {t("termChange.original")}
            </TableHead>
            <TableHead
              scope="col"
              className="w-1/3 pr-0 text-right whitespace-normal"
            >
              {t("termChange.next")}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow className="hover:bg-card">
            <TableHead
              scope="row"
              className="h-auto py-2 pl-0 font-normal whitespace-normal text-muted-foreground"
            >
              {t("termChange.impact.status")}
            </TableHead>
            <TableCell className="text-right">
              <Badge variant="inactive">{t("applications.cancelled")}</Badge>
            </TableCell>
            <TableCell className="pr-0 text-right">
              <Badge variant="success">{t("applications.confirmed")}</Badge>
            </TableCell>
          </TableRow>
          {figures.map(({ key, original, next }) => (
            <TableRow
              key={key}
              className="hover:bg-card"
            >
              <TableHead
                scope="row"
                className="h-auto py-2 pl-0 font-normal whitespace-normal text-muted-foreground"
              >
                {t(`termChange.impact.${key}`)}
              </TableHead>
              <TableCell className="text-right">
                <MoneyAmount amountCzk={original} />
              </TableCell>
              <TableCell className="pr-0 text-right">
                <MoneyAmount
                  amountCzk={next}
                  className={key === "toPay" ? "font-semibold" : undefined}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  )
}
