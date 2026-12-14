import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import { isIsoDate } from "@/lib/date-input"

import { adminFeesQueryOptions } from "@/features/admin-fees/api/adminFees"
import { useAdminFeesSpreadsheetExport } from "@/features/admin-fees/hooks/useAdminFeesSpreadsheetExport"

/** The period the admin looks at (the current year to begin with), its fees and their export. */
export function useAdminFeesPeriod() {
  const year = new Date().getFullYear()
  const [from, setFrom] = useState(`${year}-01-01`)
  const [to, setTo] = useState(`${year}-12-31`)
  const isPeriodValid = isIsoDate(from) && isIsoDate(to) && from <= to
  const query = useQuery({ ...adminFeesQueryOptions(from, to), enabled: isPeriodValid })
  const spreadsheet = useAdminFeesSpreadsheetExport(
    isPeriodValid ? query.data : undefined,
    from,
    to,
  )
  return { from, setFrom, to, setTo, isPeriodValid, query, spreadsheet }
}
