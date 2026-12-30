import {
  BillingDetails,
  BillingField,
  InvoiceCustomer,
  missingBillingFields,
} from "@/modules/events/domain/billing-details"
import { EventBillingStatus, InvoiceAmounts } from "@/modules/events/domain/event-billing"

/** The settlement of an event's fee as the organizer sees it (D-373, D-374). */
export type BillingSummary = {
  status: EventBillingStatus
  billedAt: string | null
  paidAt: string | null
  /** ISO day. */
  dueOn: string | null
  /** Also the variable symbol of the payment. */
  invoiceNumber: string | null
  amounts: InvoiceAmounts | null
  /** The invoice can be downloaded: billed, and the organization's name and address are known. */
  invoiceAvailable: boolean
  /** What the invoice still lacks; empty once it can be downloaded. */
  missingDetails: BillingField[]
}

export type BillingSummaryInput = {
  status: EventBillingStatus
  billedAt: Date | null
  paidAt: Date | null
  dueOn: Date | null
  invoiceNumber: string | null
  amounts: InvoiceAmounts | null
  customer: InvoiceCustomer | null
}

export function toBillingSummary(
  billing: BillingSummaryInput,
  organizationDetails: BillingDetails,
): BillingSummary {
  const billed = billing.status !== "UNBILLED"
  // The invoice is of the snapshot; until there is one, what the organization still has to fill in.
  const missingDetails =
    billed && billing.customer === null ? missingBillingFields(organizationDetails) : []
  return {
    status: billing.status,
    billedAt: billing.billedAt?.toISOString() ?? null,
    paidAt: billing.paidAt?.toISOString() ?? null,
    dueOn: billing.dueOn?.toISOString().slice(0, 10) ?? null,
    invoiceNumber: billing.invoiceNumber,
    amounts: billing.amounts,
    invoiceAvailable: billed && billing.customer !== null,
    missingDetails,
  }
}
