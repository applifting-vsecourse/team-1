import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createInstance } from "i18next"
import { describe, expect, it } from "vitest"

import { resources } from "@/i18n/resources"

import { POLICY_SECTIONS } from "@/features/privacy-policy/lib/policy-sections"

const source = readFileSync(resolve(import.meta.dirname, "../../../../docs/LEGAL.md"), "utf8")

describe("Public privacy policy", () => {
  it.each([
    ["cs", "Česky"],
    ["en", "English"],
  ] as const)("keeps %s verbatim from docs/LEGAL.md", async (language, sourceHeading) => {
    const i18n = createInstance()
    await i18n.init({ lng: language, resources })
    const t = i18n.getFixedT(language, "privacyPolicy")
    const renderedMarkdown = [
      `### ${t("title")}`,
      t("effective"),
      ...POLICY_SECTIONS.map((section) => {
        const body =
          "bullets" in section
            ? section.bullets
                .map((bullet) => `- ${t(bullet).replaceAll(/<\/?strong>/g, "**")}`)
                .join("\n")
            : t(section.paragraph)
        return `#### ${t(section.title)}\n\n${body}`
      }),
    ].join("\n\n")

    const expected = source.split(`## ${sourceHeading}\n\n`)[1]?.split("\n\n---")[0]?.trim()
    expect(renderedMarkdown).toBe(expected)
  })
})
