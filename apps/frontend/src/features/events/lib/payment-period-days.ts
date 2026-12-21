export const MIN_DAYS = 1
export const MAX_DAYS = 60

export const isPaymentPeriod = (value: string) =>
  /^\d+$/.test(value) && Number(value) >= MIN_DAYS && Number(value) <= MAX_DAYS
