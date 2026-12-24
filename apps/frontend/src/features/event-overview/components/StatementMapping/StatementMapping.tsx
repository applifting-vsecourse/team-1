import { useState } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { focusFirstInvalidField } from "@/lib/focus-first-invalid"

import type {
  StatementColumns,
  StatementPreview,
} from "@/features/event-overview/api/bankStatements"

import { StatementColumn } from "./StatementColumn"

const required = ["date", "amount", "variableSymbol"] as const
const optional = ["payer", "message", "paymentId"] as const

type Props = {
  preview: StatementPreview
  fileName: string
  isPending: boolean
  error: string | null
  onCancel: () => void
  onProcess: (columns: StatementColumns) => void
}

// Figma: Nahrání výpisu · přiřazení sloupců
// Desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-66886
// Mobil https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67131
// Figma: Nahrání výpisu · chybí povinný sloupec
// Desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67271
// Mobil https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-67516
export function StatementMapping({
  preview,
  fileName,
  isPending,
  error,
  onCancel,
  onProcess,
}: Props) {
  const { t } = useTranslation("eventOverview", { keyPrefix: "bankStatement.mapping" })
  const [columns, setColumns] = useState<Partial<StatementColumns>>({})
  const [isSubmitted, setSubmitted] = useState(false)
  const missing = required.find((key) => columns[key] === undefined)
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const { date, amount, variableSymbol } = columns
    if (date === undefined || amount === undefined || variableSymbol === undefined) {
      setSubmitted(true)
      const form = event.currentTarget
      requestAnimationFrame(() => focusFirstInvalidField(form))
      return
    }
    onProcess({ ...columns, date, amount, variableSymbol })
  }
  return (
    <form onSubmit={submit}>
      <Card className="gap-0 rounded-lg py-0">
        <header className="space-y-1 p-4 md:px-6 md:py-5">
          <h3 className="text-lg font-semibold tracking-tight">{t("title")}</h3>
          <p className="max-w-reading text-sm wrap-anywhere text-muted-foreground">
            {t("description", { fileName })}
          </p>
        </header>
        <div
          aria-hidden
          className="hidden border-b-2 px-6 py-3 text-sm font-semibold md:grid md:grid-cols-[1fr_1.6fr_1.8fr] md:gap-6"
        >
          <span>{t("field")}</span>
          <span>{t("column")}</span>
          <span>{t("samples")}</span>
        </div>
        {[...required, ...optional].map((field) => (
          <StatementColumn
            key={field}
            field={field}
            preview={preview}
            columns={columns}
            isPending={isPending}
            isSubmitted={isSubmitted}
            onChange={(value) => setColumns({ ...columns, [field]: value })}
          />
        ))}
        <div className="flex flex-col gap-4 p-4 md:p-6">
          {isSubmitted && missing ? (
            <Alert variant="destructive">
              <TriangleAlert aria-hidden />
              <AlertTitle className="text-field-error">
                {t("missing", { field: t(missing) })}
              </AlertTitle>
              <AlertDescription>
                <span className="hidden md:inline">{t("hint")}</span>
                <span className="md:hidden">{t("mobileHint")}</span>
              </AlertDescription>
            </Alert>
          ) : null}
          {error && (
            <Alert variant="destructive">
              <AlertTitle>{error}</AlertTitle>
            </Alert>
          )}
          <div className="flex flex-col gap-3 md:flex-row-reverse">
            <Button
              size="lg"
              type="submit"
              disabled={isPending}
              aria-busy={isPending}
            >
              {t(isPending ? "pending" : "process")}
            </Button>
            <Button
              size="lg"
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={onCancel}
            >
              {t("cancel")}
            </Button>
          </div>
        </div>
      </Card>
    </form>
  )
}
