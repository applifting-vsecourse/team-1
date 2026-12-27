import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { OrganizationBillingCard } from "@/features/admin-organizations/components/OrganizationBillingCard"

const empty = { name: null, ico: null, dic: null, street: null, postalCode: null, city: null }

describe("OrganizationBillingCard", () => {
  it("says what is missing instead of a blank card", () => {
    render(
      <OrganizationBillingCard
        details={empty}
        isMissing
      />,
    )
    expect(screen.getByText("Billing details missing")).toBeInTheDocument()
    expect(
      screen.getByText("The organizers fill them in under the organization settings."),
    ).toBeInTheDocument()
  })

  it("shows the details read only, with the address in one line", () => {
    render(
      <OrganizationBillingCard
        details={{
          name: "Alpine Collective, z. s.",
          ico: "08765432",
          dic: "CZ08765432",
          street: "Horská 1203/12",
          postalCode: "460 01",
          city: "Liberec",
        }}
        isMissing={false}
      />,
    )
    expect(screen.getByText("Horská 1203/12, 460 01 Liberec")).toBeInTheDocument()
    expect(screen.getByText("CZ08765432")).toBeInTheDocument()
    expect(screen.queryByText("Billing details missing")).toBeNull()
    expect(screen.queryByRole("button")).toBeNull()
  })
})
