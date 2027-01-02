import { describe, expect, it } from "vitest"

import { EVENT_PHOTO } from "@/features/events/api/events"
import {
  catalogReason,
  changedValues,
  isSamePublicPage,
  photoProblem,
  publicPageValues,
  validatePublicPage,
} from "@/features/events/components/PublicPageForm/lib/public-page"

const filled = {
  name: "Letní kemp",
  description: "Popis",
  location: "Lipno",
  contactEmail: "info@alpine.example",
  contactPhone: "+420 777 000 001",
  publishedInCatalog: true,
}

describe("validatePublicPage", () => {
  it("accepts a complete page", () => {
    expect(validatePublicPage(filled)).toEqual({})
  })

  it("needs a name", () => {
    expect(validatePublicPage({ ...filled, name: "  " })).toEqual({ name: "nameRequired" })
  })

  it("checks the e-mail and the phone number formats", () => {
    expect(validatePublicPage({ ...filled, contactEmail: "nope", contactPhone: "abc" })).toEqual({
      contactEmail: "emailInvalid",
      contactPhone: "phoneInvalid",
    })
  })

  it("lets an incomplete page be saved while it is not in the catalog", () => {
    expect(
      validatePublicPage({
        ...filled,
        description: "",
        location: "",
        contactEmail: "",
        contactPhone: "",
        publishedInCatalog: false,
      }),
    ).toEqual({})
  })

  it("asks for description, venue and e-mail before the catalog", () => {
    expect(
      validatePublicPage({ ...filled, description: "", location: " ", contactEmail: "" }),
    ).toEqual({
      description: "requiredForCatalog",
      location: "requiredForCatalog",
      contactEmail: "requiredForCatalog",
    })
  })
})

describe("values of the public page", () => {
  it("shows a missing text as an empty field", () => {
    expect(publicPageValues({ ...filled, description: null, contactPhone: null })).toEqual({
      ...filled,
      description: "",
      contactPhone: "",
    })
  })

  it("sends only what differs from the baseline", () => {
    const edited = { ...filled, name: "Jarní kemp" }
    expect(changedValues(edited, filled)).toEqual({ name: "Jarní kemp" })
    expect(isSamePublicPage(edited, filled)).toBe(false)
    expect(isSamePublicPage({ ...filled }, filled)).toBe(true)
  })
})

describe("catalogReason", () => {
  const event = { allTermsStarted: false, publishedInCatalog: false, applicationsOpen: false }

  it("puts started terms before every other reason", () => {
    expect(catalogReason({ ...event, allTermsStarted: true, publishedInCatalog: true })).toBe(
      "publicPage.allTermsStarted",
    )
  })

  it("tells what is missing for the catalog", () => {
    expect(catalogReason({ ...event, publishedInCatalog: true })).toBe(
      "publicPage.catalogAwaitingRegistration",
    )
    expect(catalogReason({ ...event, applicationsOpen: true })).toBe(
      "publicPage.catalogDirectApplication",
    )
    expect(catalogReason(event)).toBe("publicPage.catalogUnpublished")
  })
})

describe("photoProblem", () => {
  it("accepts a supported photo up to the limit", () => {
    const type = EVENT_PHOTO.types[0]
    expect(photoProblem({ type, size: EVENT_PHOTO.maxBytes })).toBeNull()
    expect(photoProblem({ type, size: EVENT_PHOTO.maxBytes + 1 })).toBe("tooLarge")
    expect(photoProblem({ type: "application/pdf", size: 1 })).toBe("invalidType")
  })
})
