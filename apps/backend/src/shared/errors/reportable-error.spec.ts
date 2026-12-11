import { BadRequestException, HttpStatus, NotFoundException } from "@nestjs/common"
import { AppException } from "./app.exception"
import { isReportable } from "./reportable-error"

describe("isReportable", () => {
  it("reports unexpected errors and 5xx", () => {
    expect(isReportable(new Error("boom"))).toBe(true)
    expect(isReportable("thrown string")).toBe(true)
    expect(isReportable(new AppException(HttpStatus.SERVICE_UNAVAILABLE, "INTERNAL"))).toBe(true)
  })

  it("doesn't report 4xx answers", () => {
    expect(isReportable(new AppException(HttpStatus.CONFLICT, "EMAIL_TAKEN"))).toBe(false)
    expect(isReportable(new BadRequestException())).toBe(false)
    expect(isReportable(new NotFoundException())).toBe(false)
  })

  it("doesn't report Express' own 4xx (too large body), but its 5xx", () => {
    const tooLarge = Object.assign(new Error("request entity too large"), {
      type: "entity.too.large",
      status: 413,
      statusCode: 413,
    })

    expect(isReportable(tooLarge)).toBe(false)
    expect(isReportable(Object.assign(new Error("boom"), { status: 500 }))).toBe(true)
  })
})
