import { isApiDocsPath } from "./api-docs-paths"

describe("isApiDocsPath", () => {
  it.each([
    "/api/docs",
    "/api/docs/",
    "/api/docs/swagger-ui.css",
    "/api/docs-json?x=1",
    "/api/auth/reference",
    "/API/Auth/Reference",
    "/api/auth/./reference",
    "/api/auth/x/../reference",
    "/api/auth/x/%2e%2e/reference",
    "/api/auth/x/%2E%2E/reference",
    "/api/auth/x\\..\\reference",
    "/api/auth/%2e/open-api/generate-schema",
    "/api//auth/reference",
    "//api/auth/reference",
    "/api/auth/x%2f..%2freference",
    "/api/auth/%72eference",
    "http://host/api/docs-json",
    "HTTP://host:4050/api/auth/./reference",
  ])("guards %s", (url) => {
    expect(isApiDocsPath(url)).toBe(true)
  })

  it.each([
    "/api/auth/get-session",
    "/api/auth/sign-in/email",
    "/api/auth/references",
    "/api/docsx",
    "/api/me",
    "/api/auth/x/%",
  ])("lets %s through", (url) => {
    expect(isApiDocsPath(url)).toBe(false)
  })
})
