import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { createInstance } from "i18next"
import { format } from "prettier"
import { describe, expect, it } from "vitest"

import { resources } from "@/i18n/resources"

import { POLICY_SECTIONS } from "@/features/privacy-policy/lib/policy-sections"

const markdownOptions = { parser: "markdown", proseWrap: "never" } as const
const source = format(
  readFileSync(resolve(import.meta.dirname, "../../../../docs/LEGAL.md"), "utf8"),
  markdownOptions,
)

describe("Public privacy policy", () => {
  it.each([
    ["cs", "Česky"],
    ["en", "English"],
  ] as const)("matches the %s policy in docs/LEGAL.md", async (language, sourceHeading) => {
    const i18n = createInstance()
    await i18n.init({ lng: language, resources })
    const t = i18n.getFixedT(language, "privacyPolicy")
    const renderedMarkdown = [
      `### ${t("title")}`,
      t("effective"),
      t("studentProjectNotice"),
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

    const expected = (await source).split(`## ${sourceHeading}\n\n`)[1]?.split("\n\n---")[0]
    expect((await format(renderedMarkdown, markdownOptions)).trim()).toBe(expected?.trim())
  })
})
