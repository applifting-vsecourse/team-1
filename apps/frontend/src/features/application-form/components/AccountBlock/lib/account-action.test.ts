import { describe, expect, it } from "vitest"

import { accountAction } from "@/features/application-form/components/AccountBlock/lib/account-action"

const application = {
  id: "a1",
  firstName: "Jana",
  lastName: "Nováková",
  code: "LK-1",
  variableSymbol: "1000",
  terms: [],
  paymentStatus: "NOTHING_DUE" as const,
  payment: null,
}
const data = {
  eventName: "Camp",
  email: "Anna@example.com",
  isNewAccount: false,
  applications: [application],
}
const owner = { email: "anna@example.com", mustSetPassword: false }

describe("accountAction", () => {
  it("offers nothing while the session is loading", () => {
    expect(accountAction(data, "loading")).toBeNull()
  })

  it("asks everyone but the owner to sign in", () => {
    expect(accountAction(data, null)).toEqual({ kind: "signIn" })
    expect(accountAction(data, { ...owner, email: "x@example.com" })).toEqual({ kind: "signIn" })
  })

  it("leads the owner to the password, the application or the list", () => {
    expect(accountAction(data, { ...owner, mustSetPassword: true })).toEqual({
      kind: "setPassword",
    })
    expect(accountAction(data, owner)).toEqual({ kind: "viewApplication", applicationId: "a1" })
    expect(accountAction({ ...data, applications: [application, application] }, owner)).toEqual({
      kind: "viewApplications",
    })
  })
})
