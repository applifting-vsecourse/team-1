import { ErrorCode } from "@/shared/errors/error-code"

/** Billing details of an organization (D-368); filling them in is optional. */
export type BillingDetails = {
  name: string | null
  ico: string | null
  dic: string | null
  street: string | null
  postalCode: string | null
  city: string | null
}

export type BillingField = keyof BillingDetails

export const EMPTY_BILLING_DETAILS: BillingDetails = {
  name: null,
  ico: null,
  dic: null,
  street: null,
  postalCode: null,
  city: null,
}

/** What the invoice cannot do without (D-374); ICO and DIC stay optional. */
const REQUIRED_FOR_INVOICE = ["name", "street", "postalCode", "city"] as const

export type InvoiceCustomer = BillingDetails & {
  name: string
  street: string
  postalCode: string
  city: string
}

/** Trims every part; a blank one is no value. The postal code is stored as „123 45“. */
export function normalizeBillingDetails(input: Partial<BillingDetails>): BillingDetails {
  const clean = (value: string | null | undefined): string | null => {
    const trimmed = value?.trim().replace(/\s+/g, " ")
    return trimmed ? trimmed : null
  }
  const postalCode = clean(input.postalCode)
  return {
    name: clean(input.name),
    ico: clean(input.ico)?.replace(/\s/g, "") ?? null,
    dic: clean(input.dic)?.replace(/\s/g, "").toUpperCase() ?? null,
    street: clean(input.street),
    postalCode:
      postalCode && /^\d{3} ?\d{2}$/.test(postalCode)
        ? postalCode.replace(/^(\d{3}) ?(\d{2})$/, "$1 $2")
        : postalCode,
    city: clean(input.city),
  }
}

/**
 * Why the details cannot be saved: the first format error in the order of the form (formats only, not
 * whether the company exists), then anything the invoice needs and is missing (D-391).
 */
export function billingDetailsError(details: BillingDetails): ErrorCode | null {
  if (details.ico !== null && !/^\d{8}$/.test(details.ico)) return "BILLING_ICO_INVALID"
  if (details.dic !== null && !/^[A-Z]{2}\d{8,10}$/.test(details.dic)) return "BILLING_DIC_INVALID"
  if (details.postalCode !== null && !/^\d{3} \d{2}$/.test(details.postalCode)) {
    return "BILLING_POSTAL_CODE_INVALID"
  }
  if (missingBillingFields(details).length > 0) return "BILLING_DETAILS_INCOMPLETE"
  return null
}

export function missingBillingFields(details: BillingDetails): BillingField[] {
  return REQUIRED_FOR_INVOICE.filter((field) => details[field] === null)
}

/** The invoice needs the name and the whole address; the ICO and DIC do not. */
export function toInvoiceCustomer(details: BillingDetails): InvoiceCustomer | null {
  const { name, street, postalCode, city } = details
  return name && street && postalCode && city
    ? { ...details, name, street, postalCode, city }
    : null
}
