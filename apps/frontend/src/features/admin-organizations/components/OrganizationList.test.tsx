import { screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { renderTestRoute } from "@/test/render-test-route"

import type { Organization } from "@/features/admin-organizations/api/adminOrganizations"
import { OrganizationList } from "@/features/admin-organizations/components/OrganizationList"

const noDetails = { name: null, ico: null, dic: null, street: null, postalCode: null, city: null }
const organization = (over: Partial<Organization>): Organization => ({
  organizationId: "o1",
  name: "Alpine Collective",
  createdAt: "2026-09-14T08:00:00.000Z",
  organizerCount: 3,
  eventCount: 3,
  participants: 92,
  feeCzk: 4760,
  billingDetails: noDetails,
  missingBilling: [],
  ...over,
})

describe("OrganizationList", () => {
  it("marks only the organizations whose invoice cannot be issued yet", async () => {
    renderTestRoute(
      <OrganizationList
        organizations={[
          organization({}),
          organization({
            organizationId: "o2",
            name: "Sportovní klub Delfín",
            missingBilling: ["name", "street", "postalCode", "city"],
          }),
        ]}
      />,
    )

    // Once in the table and once in the phone list.
    expect(await screen.findAllByText("Billing details missing")).toHaveLength(2)
    expect(screen.getAllByText("Alpine Collective").length).toBeGreaterThan(0)
  })
})
