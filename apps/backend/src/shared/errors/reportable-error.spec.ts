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
})
