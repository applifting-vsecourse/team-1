import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const css = readFileSync(resolve(process.cwd(), "src/styles/global.css"), "utf8")

const printBlock = css.slice(css.indexOf("@media print"), css.indexOf("The disclosure arrow"))

describe("print stylesheet", () => {
  // Hidden content keeps its layout height and pushes the printed block onto blank pages (#697).
  it("removes everything outside the print area from the layout instead of hiding it", () => {
    expect(printBlock).toContain("data-print-area")
    expect(printBlock).not.toContain("visibility")
    expect(printBlock).toContain("display: none")
  })

  it("flattens the ancestors of the print area so nothing clips the pages", () => {
    expect(printBlock).toMatch(/:has\(\[data-print-area\]\)[^{]*\{[^}]*overflow: visible/)
    expect(printBlock).toMatch(/:has\(\[data-print-area\]\)[^{]*\{[^}]*height: auto/)
  })

  // The tinted app canvas used up colour ink; the dark theme printed dark on dark (#861).
  it("prints on white surfaces in both themes", () => {
    expect(printBlock).toMatch(/html:has\(\[data-print-area\]\)[^{]*\{[^}]*color-scheme: light/)
    for (const token of ["--background", "--card"]) {
      expect(printBlock).toMatch(
        new RegExp(`body:has\\(\\[data-print-area\\]\\)\\s*\\{[^}]*${token}: #fff;`),
      )
    }
  })

  // A flex container fragments badly across pages: a blank last page, a room split in two (#697).
  it("prints the area itself as a block", () => {
    expect(printBlock).toMatch(/\[data-print-area\]\s*\{\s*display: block !important/)
  })
})
