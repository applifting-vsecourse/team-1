// Měřitelná kritéria pilotu nad běžící auditní kopií. Výstup: out/mereni-<část>.json a přehled v konzoli.
//   node mereni.mjs [rychlost|obrazovky|odolnost]   bez části proběhne vše (asi minuta)
// Rychlost nepouštějte souběžně s ničím jiným, zkreslila by se.
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
import { API, chromium, HERE, newContext, REPO, signIn, URL_FE } from "./lib.mjs"

// axe-core je v repu jako závislost eslint-plugin-jsx-a11y, nic se neinstaluje.
const fe = createRequire(path.join(REPO, "apps/frontend/package.json"))
const axePath = createRequire(fe.resolve("eslint-plugin-jsx-a11y")).resolve("axe-core/axe.min.js")

const browser = await chromium.launch()
const ids = {}
const states = {}
for (const ucet of ["organizator", "zatez"]) {
  const c = await browser.newContext()
  await signIn(c, ucet)
  for (const e of await (await c.request.get(`${API}/organizer/events`)).json()) ids[e.publicToken] = e.id
  states[ucet] = await c.storageState()
  await c.close()
}
const org = (token, rest) => `/organizer/events/${ids[token]}/${rest}`
const fillForm = async (p) => {
  await p.getByLabel("Jméno *", { exact: true }).fill("Test")
  await p.getByLabel("Příjmení *", { exact: true }).fill("Měření")
  await p.getByRole("textbox", { name: "Datum narození *" }).fill("1. 1. 2000")
  await p.getByRole("combobox", { name: "Pohlaví *" }).click()
  await p.getByRole("option", { name: "Žena", exact: true }).click()
  await p.locator("main").getByRole("checkbox").first().check()
  await p.getByLabel("Kontaktní e-mail *").fill("mereni@example.com")
  await p.getByRole("checkbox", { name: /Souhlasím/ }).check()
}
const review = async (p) => {
  await fillForm(p)
  await p.getByRole("button", { name: "Pokračovat na kontrolu" }).click()
  await p.getByRole("button", { name: "Odeslat přihlášku" }).waitFor()
}
const recordDialog = async (p) => {
  await p.getByRole("button", { name: "Zobrazit v tabulce: Po lhůtě" }).click()
  await p.getByRole("button", { name: /^Zapsat platbu/ }).first().click()
  await p.getByRole("dialog").waitFor()
}
const [C, BIG] = ["ekonomika-c-zisk", "stress-velka-akce"]
const SCREENS = {
  "stranka-akce": { url: `/events/${C}` },
  formular: { url: `/apply/${C}` },
  "formular-chyby": { url: `/apply/${C}`, act: (p) => p.getByRole("button", { name: "Pokračovat na kontrolu" }).click() },
  kontrola: { url: `/apply/${C}`, act: review },
  "formular-100-terminu": { url: "/apply/stress-velka-akce" },
  platby: { ucet: "organizator", url: org(C, "payments") },
  "zapis-platby": { ucet: "organizator", url: org(C, "payments"), act: recordDialog },
  "nahrani-vypisu": { ucet: "organizator", url: org(C, "payments/import") },
  "platby-1500": { ucet: "zatez", url: org(BIG, "payments") },
}
const open = async ({ ucet, url }, velikost, jazyk) => {
  const context = await newContext(browser, velikost, jazyk)
  if (ucet) await context.addCookies(states[ucet].cookies)
  const page = await context.newPage()
  await page.goto(URL_FE + url)
  await page.locator("main h1").first().waitFor()
  await page.waitForLoadState("networkidle")
  return { context, page }
}

async function screen(name, def, velikost) {
  const { context, page } = await open(def, velikost)
  await def.act?.(page)
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(HERE, "out/mereni", `${name}-${velikost}.png`), fullPage: true })
  const dom = await page.evaluate((mobil) => {
    const root = document.querySelector("[role=dialog]") ?? document.body
    const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[aria-hidden=true], .sr-only") }
    const label = (e) => (e.getAttribute("aria-label") || e.innerText || e.id || e.tagName).trim().slice(0, 50)
    // Cíl zvětšuje i popisek a pseudoprvek; odkazy uvnitř věty mají v normě výjimku.
    const size = (e) => {
      const boxes = [e, e.closest("label"), e.id && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)].filter(Boolean).map((x) => x.getBoundingClientRect())
      const after = getComputedStyle(e, "::after")
      const extra = after.content !== "none" && after.position === "absolute" ? [parseFloat(after.width) || 0, parseFloat(after.height) || 0] : [0, 0]
      return [Math.max(extra[0], ...boxes.map((b) => b.width)), Math.max(extra[1], ...boxes.map((b) => b.height))]
    }
    const min = mobil ? 44 : 24
    const targets = [...root.querySelectorAll("a[href], button, input, select, textarea, [role=checkbox], [role=radio], [role=combobox]")]
      .filter((e) => visible(e) && !(e.tagName === "A" && e.closest("p, label") && e.parentElement.innerText.trim() !== e.innerText.trim()))
    return {
      vodorovnyPosun: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      maleCile: [...new Set(targets.filter((e) => size(e).some((v) => v < min - 0.5)).map((e) => `${label(e)} ${size(e).map(Math.round).join("×")}`))],
      nadpisyH1: document.querySelectorAll("h1").length,
      primarni: [...root.querySelectorAll("a, button")].filter((e) => visible(e) && /(^|\s)bg-primary(\s|$)/.test(e.className)).map(label),
      slovMain: (root.querySelector("main") ?? root).innerText.split(/\s+/).length,
    }
  }, velikost === "mobil")
  await page.addScriptTag({ path: axePath })
  const axe = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })
    .then((r) => { if (!r.passes.length) throw new Error("axe nic nezkontroloval"); return r }).then((r) => r.violations.map((v) => ({ id: v.id, dopad: v.impact, pocet: v.nodes.length, priklad: v.nodes[0].target.join(" ").slice(0, 120) }))))
  await context.close()
  // Angličtina: jen přetékání.
  const en = await open(def, velikost, "en-GB")
  const posunEn = await en.page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth))
  await en.context.close()
  return { obrazovka: name, velikost, ...dom, vodorovnyPosunEn: posunEn, axe }
}

/** Rychlost: medián ze 3 načtení po sobě, bez souběhu; mobil se zpomaleným procesorem 4×. */
async function speed(name, velikost, interact) {
  const runs = []
  for (let i = 0; i < 3; i++) {
    const context = await newContext(browser, velikost)
    if (SCREENS[name].ucet) await context.addCookies(states[SCREENS[name].ucet].cookies)
    const page = await context.newPage()
    if (velikost === "mobil") await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 })
    await page.addInitScript(() => {
      window.m = { lcp: 0, cls: 0, inp: 0 }
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.m.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true })
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.m.cls += e.value })).observe({ type: "layout-shift", buffered: true })
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.interactionId) window.m.inp = Math.max(window.m.inp, e.duration) })).observe({ type: "event", durationThreshold: 16, buffered: true })
    })
    await page.goto(URL_FE + SCREENS[name].url)
    await page.waitForLoadState("networkidle")
    await interact(page)
    await page.waitForTimeout(400)
    runs.push(await page.evaluate(() => window.m))
    await context.close()
  }
  const median = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[1]
  return { obrazovka: name, velikost, lcpMs: Math.round(median("lcp")), inpMs: Math.round(median("inp")), cls: Number(median("cls").toFixed(3)) }
}

/** Odolnost: co se stane s vyplněnými daty. */
const RESILIENCE = {
  "Obnovení stránky zachová přihlášku": async () => {
    const { context, page } = await open(SCREENS.formular, "mobil")
    await fillForm(page)
    await page.waitForTimeout(600)
    await page.reload()
    await page.getByLabel("Jméno *", { exact: true }).waitFor()
    const ok = (await page.getByLabel("Kontaktní e-mail *").inputValue()) === "mereni@example.com"
    await context.close()
    return ok
  },
  "Výpadek sítě při odeslání: hláška a po připojení se přihláška dokončí": async () => {
    const { context, page } = await open(SCREENS.formular, "mobil")
    await review(page)
    await context.setOffline(true)
    await page.getByRole("button", { name: "Odeslat přihlášku" }).click()
    const told = await page.getByText(/offline|připojení/i).first().waitFor({ timeout: 8000 }).then(() => true, () => false)
    await page.screenshot({ path: path.join(HERE, "out/mereni/vypadek-odeslani.png") })
    await context.setOffline(false)
    const done = () => page.waitForURL(/\/apply\/confirmation\//, { timeout: 6000 }).then(() => true, () => false)
    let sent = await done()
    if (!sent) {
      await page.getByRole("button", { name: /Odeslat přihlášku|znovu/i }).first().click({ timeout: 3000 }).catch(() => {})
      sent = await done()
    }
    await context.close()
    return told && sent
  },
  "Chyba serveru při zápisu platby: částka v dialogu zůstane": async () => {
    const { context, page } = await open(SCREENS.platby, "desktop")
    await recordDialog(page)
    const dialog = page.getByRole("dialog")
    await dialog.getByRole("radio", { name: "Zapsat jinou částku" }).click()
    await dialog.getByRole("textbox").first().fill("1234")
    await page.route("**/api/**", (r) => (r.request().method() === "GET" ? r.continue() : r.fulfill({ status: 500, json: { statusCode: 500, code: "INTERNAL", message: "x" } })))
    await dialog.getByRole("button", { name: "Zapsat platbu" }).click()
    const ok = await page.getByRole("alert").first().waitFor({ timeout: 8000 }).then(() => true, () => false)
    const kept = (await dialog.getByRole("textbox").first().inputValue().catch(() => "")).replace(/\s/g, "") === "1234"
    await page.screenshot({ path: path.join(HERE, "out/mereni/chyba-zapisu.png") })
    await context.close()
    return ok && kept
  },
}

fs.mkdirSync(path.join(HERE, "out/mereni"), { recursive: true })
// Rychlost samostatně, až potom souběžné kontroly po čtyřech, aby si nezkreslily výsledek.
const open100 = (p) => p.locator("main").getByRole("checkbox").first().click()
const filter = (p) => p.getByRole("button", { name: "Zobrazit v tabulce: Po lhůtě" }).click()
const part = process.argv[2]
const want = (p) => !part || part === p
const rychlost = []
if (want("rychlost")) for (const args of [["formular", "mobil", open100], ["formular-100-terminu", "mobil", open100], ["platby", "desktop", filter], ["platby-1500", "desktop", filter]])
  rychlost.push(await speed(...args).catch((e) => ({ obrazovka: args[0], chyba: e.message.split("\n")[0] })))
const jobs = !want("obrazovky") ? [] : Object.entries(SCREENS).flatMap(([n, d]) => ["mobil", "desktop"].map((v) => async () =>
  screen(n, d, v).catch((e) => ({ obrazovka: n, velikost: v, chyba: e.message.split("\n").slice(0, 3).join(" | ") }))))
const obrazovky = []
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) obrazovky.push(await jobs.shift()()) }))
const odolnost = Object.fromEntries(await Promise.all(Object.entries(want("odolnost") ? RESILIENCE : {}).map(async ([n, f]) => [n, await f().catch((e) => `chyba: ${e.message.split("\n")[0]}`)])))
await browser.close()
fs.writeFileSync(path.join(HERE, `out/mereni-${part ?? "vse"}.json`), JSON.stringify({ cas: new Date().toISOString(), rychlost, obrazovky, odolnost }, null, 2))
console.table(rychlost)
console.table(obrazovky.map((o) => ({ obrazovka: o.obrazovka, velikost: o.velikost, posun: o.vodorovnyPosun, posunEn: o.vodorovnyPosunEn, maleCile: o.maleCile?.length, h1: o.nadpisyH1, primarni: o.primarni?.length, axe: o.axe?.map((a) => `${a.id}(${a.pocet})`).join(" "), chyba: o.chyba })))
console.log(odolnost)
process.exitCode = [...rychlost, ...obrazovky].some((x) => x.chyba) || Object.values(odolnost).some((v) => typeof v === "string") ? 1 : 0
