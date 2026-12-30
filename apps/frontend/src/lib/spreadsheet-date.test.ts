import { describe, expect, it } from "vitest"

import { i18n } from "@/i18n"
import { spreadsheetDate, spreadsheetDateTime } from "@/lib/spreadsheet-date"

describe("spreadsheet date cells", () => {
  it("keeps the local day and time as the UTC ones Excel reads", async () => {
    await i18n.changeLanguage("en")
    expect(spreadsheetDate("2027-07-12")).toEqual({
      value: new Date("2027-07-12T00:00:00Z"),
      format: "d mmm yyyy",
    })
    // COUNTIF groups by serial number, so two times on one day must give the same value.
    expect(spreadsheetDate("2026-11-01T13:00:00").value).toEqual(
      spreadsheetDate("2026-11-01T15:00:00").value,
    )
    await i18n.changeLanguage("cs")
    // Without a zone the value is a local time, whatever zone the test runs in.
    expect(spreadsheetDateTime("2027-12-31T23:30")).toEqual({
      value: new Date("2027-12-31T23:30:00Z"),
      format: "d. m. yyyy h:mm",
    })
    await i18n.changeLanguage("en")
  })
})
