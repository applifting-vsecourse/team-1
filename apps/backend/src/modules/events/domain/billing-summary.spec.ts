import { EMPTY_BILLING_DETAILS } from "@/modules/events/domain/billing-details"
import { BillingSummaryInput, toBillingSummary } from "@/modules/events/domain/billing-summary"
import { invoiceAmounts } from "@/modules/events/domain/event-billing"

const unbilled: BillingSummaryInput = {
  status: "UNBILLED",
  billedAt: null,
  paidAt: null,
  dueOn: null,
  invoiceNumber: null,
  amounts: null,
  customer: null,
}
const billed: BillingSummaryInput = {
  ...unbilled,
  status: "BILLED",
  billedAt: new Date("2026-12-31T23:15:00Z"),
  dueOn: new Date("2027-01-31"),
  invoiceNumber: "2027000001",
  amounts: invoiceAmounts(90),
}
const customer = {
  ...EMPTY_BILLING_DETAILS,
  name: "Spolek",
  street: "Horská 2",
  postalCode: "460 01",
  city: "Liberec",
}

describe("toBillingSummary", () => {
  it("hides the invoice and missing fields until billing", () => {
    expect(toBillingSummary(unbilled, EMPTY_BILLING_DETAILS)).toMatchObject({
      invoiceAvailable: false,
      missingDetails: [],
    })
  })
  it("lists only missing required fields until the first complete address", () => {
    expect(toBillingSummary(billed, { ...customer, street: null, city: null })).toMatchObject({
      invoiceAvailable: false,
      missingDetails: ["street", "city"],
    })
  })
  it.each(["BILLED", "PAID"] as const)(
    "keeps the %s invoice available after the address is cleared",
    (status) => {
      expect(
        toBillingSummary(
          {
            ...billed,
            status,
            paidAt: status === "PAID" ? new Date("2027-01-02") : null,
            customer,
          },
          EMPTY_BILLING_DETAILS,
        ),
      ).toMatchObject({
        invoiceAvailable: true,
        missingDetails: [],
        invoiceNumber: billed.invoiceNumber,
        amounts: billed.amounts,
      })
    },
  )
})
