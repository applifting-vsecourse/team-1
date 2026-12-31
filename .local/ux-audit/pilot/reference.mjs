// Referenční průchod: ověří, že úkoly pilotu jdou splnit, a spočítá kroky nejkratší známé cesty.
// Krok = klik, vyplnění pole, stisk klávesy nebo nahrání souboru. Spouští se nad čerstvými daty.
import fs from "node:fs"
import path from "node:path"
import { ACCOUNTS, chromium, HERE, newContext, signIn, URL_FE } from "./lib.mjs"

const only = process.argv[2]
const browser = await chromium.launch()
const dir = path.join(HERE, "out/reference")
fs.mkdirSync(dir, { recursive: true })

const person = async (s, scope, [first, last, birth, gender]) => {
  await s.fill(scope.getByLabel("Jméno *", { exact: true }), first)
  await s.fill(scope.getByLabel("Příjmení *", { exact: true }), last)
  await s.fill(scope.getByRole("textbox", { name: "Datum narození *" }), birth)
  await s.click(scope.getByRole("combobox", { name: "Pohlaví *" }))
  await s.click(s.page.getByRole("option", { name: gender, exact: true }))
}
const finish = async (s, email) => {
  await s.fill(s.page.getByLabel("Kontaktní e-mail *"), email)
  await s.click(s.page.getByRole("checkbox", { name: /Souhlasím/ }))
  await s.click(s.page.getByRole("button", { name: "Pokračovat na kontrolu" }))
}
const send = async (s) => {
  await s.click(s.page.getByRole("button", { name: "Odeslat přihlášku" }))
  await s.page.waitForURL(/\/apply\/confirmation\//)
  await s.page.getByRole("heading", { level: 1, name: "Přihlášku jsme přijali" }).waitFor()
}
const event = async (s, name) => {
  await s.click(s.page.getByRole("link", { name }))
  await s.click(s.page.getByRole("link", { name: "Platby", exact: true }))
}
const overdue = (s) => s.click(s.page.getByRole("button", { name: "Zobrazit v tabulce: Po lhůtě" }))

const TASKS = {
  P1: ["mobil", null, "/events/ekonomika-c-zisk", async (s) => {
    await s.click(s.page.getByRole("link", { name: "Podat přihlášku" }))
    await person(s, s.page, ["Klára", "Pilotní", "12. 5. 2001", "Žena"])
    await s.click(s.page.getByRole("checkbox", { name: /11\.–17\. 7\. 2027/ }))
    await finish(s, "klara.pilotni@example.com")
    await send(s)
  }],
  P2: ["mobil", null, "/apply/ekonomika-c-zisk", async (s) => {
    const p = s.page
    await person(s, p, ["Ema", "Pilotní", "3. 4. 2014", "Žena"])
    await s.click(p.getByRole("checkbox", { name: /4\.–10\. 7\. 2027/ }).first())
    await s.click(p.getByRole("button", { name: "Přidat dalšího účastníka" }))
    await s.fill(p.getByLabel("Jméno *", { exact: true }).nth(1), "Jonáš")
    await s.fill(p.getByLabel("Příjmení *", { exact: true }).nth(1), "Pilotní")
    await s.fill(p.getByRole("textbox", { name: "Datum narození *" }).nth(1), "8. 9. 2015")
    await s.click(p.getByRole("combobox", { name: "Pohlaví *" }).nth(1))
    await s.click(p.getByRole("option", { name: "Muž", exact: true }))
    await s.click(p.getByRole("checkbox", { name: /11\.–17\. 7\. 2027/ }).nth(1))
    await finish(s, "rodic.pilotni@example.com")
    await s.click(p.getByRole("button", { name: "Upravit údaje" }).nth(1))
    await s.fill(p.getByRole("textbox", { name: "Datum narození *" }).nth(1), "8. 9. 2016")
    await s.click(p.getByRole("button", { name: "Pokračovat na kontrolu" }))
    await p.getByText("8. 9. 2016").waitFor()
    await send(s)
  }],
  P3: ["mobil", null, "/apply/stress-velka-akce", async (s) => {
    await person(s, s.page, ["Marek", "Pilotní", "1. 2. 1999", "Muž"])
    await s.click(s.page.getByRole("checkbox", { name: /3\.–9\. 4\. 2028/ }))
    await finish(s, "marek.pilotni@example.com")
    await send(s)
  }],
  P4: ["desktop", null, "/apply/ekonomika-c-zisk", async (s) => {
    const p = s.page
    const box = (name) => p.getByRole("textbox", { name })
    await p.getByLabel("Příjmení *").waitFor()
    await s.type(box("Jméno *"), "Petr")
    await s.type(box("Příjmení *"), "Pilotní")
    await s.type(box("Datum narození *"), "20. 11. 1998")
    await s.key(p.getByRole("combobox", { name: "Pohlaví *" }), "Enter")
    await p.getByRole("option", { name: "Muž", exact: true }).waitFor()
    for (let i = 0; i < 5 && !(await p.getByRole("option", { name: "Muž", exact: true }).evaluate((e) => e === document.activeElement)); i++) await s.press("ArrowDown")
    await s.press("Enter")
    await s.key(p.getByRole("checkbox", { name: /4\.–10\. 7\. 2027/ }), "Space")
    await s.type(box("Kontaktní e-mail *"), "petr.pilotni@example.com")
    await s.key(p.getByRole("checkbox", { name: /Souhlasím/ }), "Space")
    await s.key(p.getByRole("button", { name: "Pokračovat na kontrolu" }), "Enter")
    await p.getByRole("button", { name: "Odeslat přihlášku" }).waitFor()
    await s.key(p.getByRole("button", { name: "Odeslat přihlášku" }), "Enter")
    await p.getByRole("heading", { level: 1, name: "Přihlášku jsme přijali" }).waitFor()
  }],
  L1: ["desktop", "organizator", "/organizer/events", async (s) => {
    await event(s, /Letní tábor U Rybníka 2027/)
    await overdue(s)
    await s.page.getByText("Dluh ve výběru").waitFor()
  }],
  L2: ["desktop", "organizator", "/organizer/events", async (s) => {
    await event(s, /Tábor Pod Hájem 2027/)
    await s.fill(s.page.getByRole("searchbox", { name: "Hledat jméno nebo VS" }), "Dobrodružná")
    await s.click(s.page.getByRole("button", { name: "Zapsat platbu Dominika Dobrodružná" }))
    await s.click(s.page.getByRole("dialog").getByRole("button", { name: "Zapsat platbu" }))
    await s.page.getByRole("dialog").waitFor({ state: "hidden" })
    await s.click(s.page.getByRole("link", { name: "Dominika Dobrodružná" }))
    await s.click(s.page.getByRole("list", { name: "Historie plateb" }).getByRole("listitem")
      .filter({ hasText: "Platba · 2 100 Kč" }).last().getByRole("button", { name: "Upravit" }))
    const dialog = s.page.getByRole("dialog")
    await s.fill(dialog.getByRole("textbox", { name: /částka/i }), "1000")
    await s.click(dialog.getByRole("button", { name: /^(Uložit|Potvrdit)/ }))
    await dialog.waitFor({ state: "hidden" })
  }],
  L3: ["desktop", "organizator", "/organizer/events", async (s) => {
    await event(s, /Tábor Pod Hájem 2027/)
    await s.click(s.page.getByRole("link", { name: "Nahrát výpis" }))
    const [chooser] = await Promise.all([
      s.page.waitForEvent("filechooser"),
      s.click(s.page.getByRole("button", { name: "Vybrat soubor" })),
    ])
    await chooser.setFiles(path.join(HERE, "vypis.csv"))
    await s.click(s.page.getByRole("button", { name: "Přiřadit Xylofonová Xenie" }))
    await s.fill(s.page.getByRole("textbox", { name: "Hledat přihlášku" }), "Xylofonová")
    await s.page.getByRole("radio", { name: /1\. týden/, checked: true }).waitFor()
    await s.click(s.page.getByRole("button", { name: "Přiřadit platbu" }))
    await s.page.getByText("Žádné nespárované platby.").waitFor()
  }],
  L4: ["desktop", "zatez", "/organizer/events", async (s) => {
    await s.fill(s.page.getByRole("searchbox", { name: "Hledat název akce" }), "Mezinárodní")
    await event(s, /^Mezinárodní letní tábor/)
    await overdue(s)
    await s.click(s.page.getByRole("button", { name: "Vybrat k výzvě" }))
    await s.click(s.page.getByRole("checkbox", { name: /Vybrat všechny/ }))
    await s.click(s.page.getByRole("button", { name: "Poslat výzvu k zaplacení" }))
    await s.click(s.page.getByRole("button", { name: "Poslat výzvu", exact: true }))
    await s.page.getByRole("dialog").waitFor({ state: "hidden" })
  }],
  L5: ["mobil", "organizator", "/organizer/events", async (s) => {
    await s.click(s.page.getByRole("link", { name: /Letní tábor U Rybníka 2027/ }))
    await s.click(s.page.getByRole("navigation", { name: "Části akce" }).getByRole("button"))
    await s.click(s.page.getByRole("dialog").getByRole("link", { name: "Platby", exact: true }))
    await s.fill(s.page.getByRole("searchbox", { name: "Hledat jméno nebo VS" }), "Fotr")
    await s.page.getByRole("heading", { level: 2, name: /^1 přihláška/ }).waitFor()
  }],
}

const results = await Promise.all(Object.entries(TASKS).filter(([id]) => !only || id === only).map(async ([id, [velikost, ucet, start, run]]) => {
  const context = await newContext(browser, velikost)
  if (ucet) await signIn(context, ucet)
  const page = await context.newPage()
  const steps = []
  const step = (fn) => async (locator, ...args) => {
    steps.push(`${fn} ${String(locator).slice(0, 110)}`)
    await locator[fn](...args)
  }
  // Jen klávesnice: k prvku se dochází tabulátorem, každý stisk je krok.
  const press = async (key) => { steps.push(`klávesa ${key}`); await page.keyboard.press(key) }
  const tabTo = async (locator) => {
    for (let i = 0; i < 80; i++) {
      if (await locator.evaluate((e) => e === document.activeElement)) return
      await press("Tab")
    }
    throw new Error(`Tabulátorem nedosažitelné: ${locator}`)
  }
  const s = {
    page, press, click: step("click"), fill: step("fill"),
    key: async (locator, key) => { await tabTo(locator); await press(key) },
    type: async (locator, text) => { await tabTo(locator); steps.push(`text ${text}`); await page.keyboard.type(text) },
  }
  let error
  try {
    await page.goto(URL_FE + start)
    await run(s)
  } catch (e) {
    error = e.message.split("\n").slice(0, 4).join(" | ")
  }
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(dir, `${id}.png`), fullPage: velikost === "mobil" })
  fs.writeFileSync(path.join(dir, `${id}.txt`), `${page.url()}\n${await page.locator("body").ariaSnapshot()}`)
  await context.close()
  return { id, kroky: steps.length, chyba: error, steps }
}))
await browser.close()
fs.writeFileSync(path.join(dir, only ? `kroky-${only}.json` : "kroky.json"), JSON.stringify(results, null, 2))
for (const r of results) console.log(r.id, r.kroky, r.chyba ?? "ok")
process.exitCode = results.some((r) => r.chyba) ? 1 : 0
