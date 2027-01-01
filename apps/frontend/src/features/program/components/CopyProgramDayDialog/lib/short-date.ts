import { formatDate } from "@/lib/date"

import { formatDayHeader } from "@/features/program/lib/days"

export const shortDate = (day: string) => `${formatDayHeader(day).weekday} ${formatDate(day)}`
