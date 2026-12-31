import {
  billingDetailsError,
  EMPTY_BILLING_DETAILS,
  missingBillingFields,
  normalizeBillingDetails,
  toInvoiceCustomer,
} from "@/modules/events/domain/billing-details"

const complete = normalizeBillingDetails({
  name: "Alpine Collective, z. s.",
  street: "Horská 1203/12",
  postalCode: "46001",
  city: "Liberec",
})

describe("billing details", () => {
  it("treats blank parts as empty and tidies the rest", () => {
    expect(
      normalizeBillingDetails({
        name: "  Spolek  ",
        ico: " 0876 5432 ",
        dic: "cz08765432",
        street: " ",
        postalCode: "46001",
        city: null,
      }),
    ).toEqual({
      name: "Spolek",
      ico: "08765432",
      dic: "CZ08765432",
      street: null,
      postalCode: "460 01",
      city: null,
    })
  })

  it("saves only with the name and the whole address, ICO and DIC stay optional", () => {
    expect(billingDetailsError(complete)).toBeNull()
    expect(billingDetailsError(EMPTY_BILLING_DETAILS)).toBe("BILLING_DETAILS_INCOMPLETE")
    for (const field of ["name", "street", "postalCode", "city"] as const) {
      expect(billingDetailsError({ ...complete, [field]: null })).toBe("BILLING_DETAILS_INCOMPLETE")
    }
  })

  it("checks only the format of the ICO, DIC and postal code", () => {
    expect(billingDetailsError({ ...complete, ico: "12345678" })).toBeNull()
    expect(billingDetailsError({ ...complete, ico: "1234567" })).toBe("BILLING_ICO_INVALID")
    expect(billingDetailsError({ ...complete, ico: "1234567A" })).toBe("BILLING_ICO_INVALID")
    expect(billingDetailsError({ ...complete, dic: "CZ12345678" })).toBeNull()
    expect(billingDetailsError({ ...complete, dic: "12345678" })).toBe("BILLING_DIC_INVALID")
    expect(billingDetailsError({ ...complete, postalCode: "4600" })).toBe(
      "BILLING_POSTAL_CODE_INVALID",
    )
  })

  it("needs the name and the whole address for an invoice, not the ICO and DIC", () => {
    expect(missingBillingFields(EMPTY_BILLING_DETAILS)).toEqual([
      "name",
      "street",
      "postalCode",
      "city",
    ])
    expect(missingBillingFields({ ...complete, city: null })).toEqual(["city"])
    expect(missingBillingFields(complete)).toEqual([])
    expect(toInvoiceCustomer(complete)).toMatchObject({ name: "Alpine Collective, z. s." })
    expect(toInvoiceCustomer({ ...complete, street: null })).toBeNull()
  })
})
