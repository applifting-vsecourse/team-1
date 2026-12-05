import { handlerUrl, isApiDocsPath } from "./api-docs-paths"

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

  it.each([
    [{ host: "localhost/api/auth/reference?" }],
    [{ host: "localhost", "x-forwarded-proto": "http://a/api/auth/reference?" }],
    [{ host: "localhost/api/auth/open-api/generate-schema#" }],
  ])("guards a path moved into the headers %j", (headers) => {
    const url = "/api/auth/ok"
    expect(isApiDocsPath(url, handlerUrl(url, headers))).toBe(true)
  })

  it("lets an ordinary host through", () => {
    const url = "/api/auth/ok"
    expect(isApiDocsPath(url, handlerUrl(url, { host: "localhost:4050" }))).toBe(false)
    expect(
      isApiDocsPath(
        url,
        handlerUrl(url, { host: "api.example.com", "x-forwarded-proto": "https" }),
      ),
    ).toBe(false)
  })
})
