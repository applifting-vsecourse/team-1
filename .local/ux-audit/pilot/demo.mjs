// Dvojice snímků „dnes × návrh“ pro rozhodnutí PM. Návrh se vloží jen do otevřené stránky, kód aplikace se nemění.
// Spouští se nad čerstvými daty: node demo.mjs [N01 …] → out/demo/<id>-dnes.png, <id>-navrh.png, demo.json
import fs from "node:fs"
import path from "node:path"
import { API, chromium, HERE, newContext, signIn, URL_FE } from "./lib.mjs"

const only = process.argv.slice(2)
const dir = path.join(HERE, "out/demo")
fs.mkdirSync(dir, { recursive: true })
const browser = await chromium.launch()
const ids = {}
for (const ucet of ["organizator", "zatez"]) {
  const c = await newContext(browser, "desktop")
  await signIn(c, ucet)
  for (const e of await (await c.request.get(`${API}/organizer/events`)).json()) ids[e.publicToken] = e
  await c.close()
}
const [C, BIG] = ["ekonomika-c-zisk", "stress-velka-akce"]
const pod = Object.values(ids).find((e) => e.name === "Tábor Pod Hájem 2027")
const org = (e, rest) => `/organizer/events/${e.id}/${rest}`

const person = async (p, i, [first, last, birth, gender, term]) => {
  await p.getByLabel("Jméno *", { exact: true }).nth(i).fill(first)
  await p.getByLabel("Příjmení *", { exact: true }).nth(i).fill(last)
  await p.getByRole("textbox", { name: "Datum narození *" }).nth(i).fill(birth)
  await p.getByRole("combobox", { name: "Pohlaví *" }).nth(i).click()
  await p.getByRole("option", { name: gender, exact: true }).click()
  await p.getByRole("checkbox", { name: term }).nth(i).click()
}
const review = async (p, email) => {
  await p.getByLabel("Kontaktní e-mail *").fill(email)
  await p.getByRole("checkbox", { name: /Souhlasím/ }).click()
  await p.getByRole("button", { name: "Pokračovat na kontrolu" }).click()
  await p.getByRole("button", { name: "Odeslat přihlášku" }).waitFor()
}
const send = async (p) => {
  await p.getByRole("button", { name: "Odeslat přihlášku" }).click()
  await p.getByRole("heading", { level: 1, name: "Přihlášku jsme přijali" }).waitFor()
}
const upload = async (p) => {
  const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: "Vybrat soubor" }).click()])
  await chooser.setFiles(path.join(HERE, "vypis.csv"))
  await p.getByText("Přeplatky", { exact: true }).last().waitFor()
}
const settle = async (p) => {
  await p.waitForLoadState("networkidle")
  await p.addStyleTag({ content: "[data-sonner-toaster]{display:none!important}" })
  await p.waitForTimeout(700)
}
const T1 = /4\.–10\. 7\. 2027/
const T2 = /11\.–17\. 7\. 2027/

// [displej, účet, adresa, příprava, úprava(nástroje), kam posunout]
const DEMO = {
  N01: ["desktop", "organizator", org(ids[C], "payments"), async (p) => {
    await p.getByRole("button", { name: "Zobrazit v tabulce: Po lhůtě" }).click()
    await p.getByRole("button", { name: "Zapsat platbu Tadeáš Táborník" }).nth(1).click()
    await p.getByRole("dialog").getByText("Doplatit").first().waitFor()
  }, async (p) => {
    await p.getByRole("dialog").getByRole("combobox").click()
    await p.getByRole("option", { name: /2\. týden/ }).click()
  }],
  N02: ["mobil", null, `/apply/${C}`, async (p) => {
    await person(p, 0, ["Klára", "Pilotní", "12. 5. 2001", "Žena", T2])
    await review(p, "klara.pilotni@example.com"); await send(p)
  }, (p) => p.evaluate(() => rowAfter("Částka k úhradě", "Splatnost", "10. 1. 2027")), "Účastník"],
  N03: ["mobil", null, `/apply/${C}`, async (p) => {
    await person(p, 0, ["Marek", "Pilotní", "1. 2. 1999", "Muž", T1])
    await review(p, "marek.pilotni@example.com")
  }, (p) => p.evaluate(() => {
    const e = find("Souhlasíte se zpracováním osobních údajů")
    const n = e.cloneNode(); n.textContent = "Když je termín plný, zařadíme vás mezi náhradníky. Do potvrzení účasti nic neplatíte."
    const row = e.closest("main div:has(svg)") ?? e
    n.style.marginBottom = "12px"; row.before(n); mark(n)
  }), "Souhlasíte se"],
  N04: ["mobil", null, `/apply/${C}`, async (p) => {
    await person(p, 0, ["Ema", "Pilotní", "3. 4. 2014", "Žena", T1])
    await p.getByRole("button", { name: "Přidat dalšího účastníka" }).click()
    await person(p, 1, ["Jonáš", "Pilotní", "8. 9. 2016", "Muž", T2])
    await review(p, "rodic.pilotni@example.com"); await send(p)
  }, (p) => p.evaluate(() => {
    const e = swap("Zaplaťte částku k úhradě podle platebních údajů níže.", "Zaplaťte každou přihlášku zvlášť podle údajů níže.")
    const n = e.cloneNode(); n.textContent = "Celkem k úhradě: 8 000 Kč · Platby: 2"; n.style.fontWeight = "600"; e.before(n); mark(n)
  })],
  N06: ["desktop", "organizator", org(pod, "payments/import"), upload, (p) => p.evaluate(() => {
    const card = [...document.querySelectorAll("main *")].filter((e) => /^Přeplatky\s*600 Kč\s*1 platba$/.test(norm(e))).at(-1)
    const grid = card.parentElement
    const four = card.cloneNode(true)
    grid.append(four); grid.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))"
    swap("1 platba", "Urban Utěšitel", card)
    swap("Přeplatky", "Nedoplatky", four); swap("600 Kč", "900 Kč", four); swap("1 platba", "Tereza Táborová", four)
  }), "Vyberte výpis"],
  N05: ["desktop", "organizator", org(pod, "payments/import"), async (p) => {
    await upload(p)
    await p.getByRole("button", { name: "Přiřadit Xylofonová Xenie" }).click()
    await p.getByRole("textbox", { name: "Hledat přihlášku" }).fill("Xylofonová")
    await p.getByRole("radio", { name: /1\. týden/, checked: true }).waitFor()
    await p.getByRole("button", { name: "Přiřadit platbu" }).click()
    await p.getByText("Žádné nespárované platby.").waitFor()
  }, (p) => p.evaluate(() => {
    swap("7 300 Kč", "9 200 Kč"); swap("4 platby", "5 plateb"); swap("1 900 Kč", "0 Kč"); swap("1 platba", "0 plateb")
  }), "Vyberte výpis"],
  N07: ["desktop", "zatez", org(ids[BIG], "payments"), async (p) => {
    await p.getByRole("button", { name: "Zobrazit v tabulce: Po lhůtě" }).click()
    await p.getByRole("button", { name: "Vybrat k výzvě" }).click()
    await p.getByRole("checkbox", { name: /Vybrat všechny/ }).click()
    await p.getByRole("button", { name: "Poslat výzvu k zaplacení" }).click()
    await p.getByRole("button", { name: "Poslat výzvu", exact: true }).click()
    await p.getByRole("dialog").waitFor({ state: "hidden" })
  }, (p) => p.evaluate(() => { for (let i = 0; i < 5; i++) swap("Čeká na odeslání", "Odeslána 31. 12. 2026") }), "Dluhy celé akce"],
  N08: ["mobil", "organizator", org(ids[C], "").replace(/\/$/, ""), async (p) => {
    await p.getByRole("link", { name: /Účastníci s dluhem/ }).click()
    await p.getByText("Tadeáš Táborník").first().waitFor()
  }, (p) => p.evaluate(() => {
    for (const [i, debt] of ["3 800 Kč", "3 800 Kč", "8 000 Kč"].entries()) {
      const badge = [...document.querySelectorAll("main *")].filter((e) => norm(e) === "Nezaplaceno" && !e.children.length)[i]
      const row = (badge.closest("[data-slot=badge]") ?? badge).parentElement
      const n = document.createElement("p"); n.textContent = `Dluh: ${debt}`; n.style.cssText = "font-size:14px;font-weight:600;margin-top:8px"
      row.after(n); mark(n)
    }
  }), "3 přihlášky"],
  N09: ["desktop", "organizator", org(pod, "payments"), async (p) => {
    await p.getByRole("searchbox", { name: "Hledat jméno nebo VS" }).fill("Dobrodružná")
    await p.getByRole("button", { name: "Zapsat platbu Dominika Dobrodružná" }).click()
    await p.getByRole("dialog").getByRole("button", { name: "Zapsat platbu" }).click()
    await p.getByRole("dialog").waitFor({ state: "hidden" })
    await openFix(p)
  }, (p) => p.evaluate(() => swap("Platba 2 100 Kč", "Platba 2 100 Kč · zapsáno 31. 12. 2026 23:25"))],
  N10: ["desktop", "organizator", org(pod, "payments"), async (p) => {
    await p.getByRole("searchbox", { name: "Hledat jméno nebo VS" }).fill("Dobrodružná")
    await openFix(p)
  }, (p) => p.evaluate(() => {
    const e = [...document.querySelectorAll("[role=dialog] *")].filter((x) => /1 000 Kč · Zbývá zaplatit/.test(norm(x))).at(-1)
    e.textContent = "Nová splatnost: 10. 1. 2027"; mark(e)
  })],
  N11: ["desktop", "organizator", org(ids[C], "payments"), async () => {}, (p) => p.evaluate(() => {
    const b = [...document.querySelectorAll("main a, main button")].find((e) => norm(e) === "Nahrát výpis")
    const n = document.createElement("p"); n.textContent = "Poslední výpis: 30. 12. 2026"
    n.style.cssText = "font-size:14px;color:var(--muted-foreground);text-align:right;margin-top:-8px"
    let row = b.parentElement; while (row.getBoundingClientRect().width < 700) row = row.parentElement
    row.after(n); n.style.width = "fit-content"; n.style.marginLeft = "auto"; mark(n)
  })],
  N12: ["desktop", null, `/apply/${C}`, async (p) => {
    for (let i = 0; i < 12; i++) {
      await p.keyboard.press("Tab")
      if (await p.evaluate(() => /^(CS|Jazyk|.*jazyk.*)$/i.test(norm(document.activeElement) || document.activeElement.getAttribute("aria-label") || ""))) return
    }
    throw new Error("Přepínač jazyka nenalezen")
  }, (p) => p.evaluate(() => { const e = document.activeElement; e.style.outline = "2px solid #0f8573"; e.style.outlineOffset = "2px"; e.style.borderRadius = "8px"; mark(e) })],
  N13: ["desktop", "organizator", org(ids[C], "payments"), async () => {}, (p) => p.evaluate(() => swap("4 přihlášky v termínu", "Účastníci: 3 · Přihlášky v termínu: 4"))],
  N14: ["desktop", "zatez", "/organizer/events", async (p) => {
    await p.getByRole("searchbox", { name: "Hledat název akce" }).fill("Mezinárodní")
    await p.getByText("Zdarma", { exact: true }).first().waitFor()
  }, (p) => p.evaluate(() => swap("Zdarma", "Bez poplatku"))],
}
async function openFix(p) {
  await p.getByRole("link", { name: "Dominika Dobrodružná" }).click()
  await p.getByRole("list", { name: "Historie plateb" }).getByRole("listitem").filter({ hasText: "Platba · 2 100 Kč" }).last().getByRole("button", { name: "Upravit" }).click()
  await p.getByRole("dialog").getByRole("textbox", { name: /částka/i }).fill("1000")
  await p.getByRole("dialog").getByText(/Zbývá zaplatit/).first().waitFor()
}

const run = async (id) => {
  const [velikost, ucet, url, prepare, patch, to] = DEMO[id]
  const context = await newContext(browser, velikost)
  if (ucet) await signIn(context, ucet)
  await context.addInitScript(() => {
    const clean = (t) => t.replace(/\s+/g, " ").trim()
    window.norm = (e) => clean(e?.textContent ?? "")
    window.find = (text, root = document.body) => {
      const hit = [...root.querySelectorAll("*")].filter((e) => !["SCRIPT", "STYLE"].includes(e.tagName) && norm(e).includes(text) && ![...e.children].some((c) => norm(c).includes(text)))[0]
      if (!hit) throw new Error(`Nenalezeno: ${text}`)
      return hit
    }
    window.mark = (e) => e.setAttribute("data-zmena", "")
    window.swap = (from, to, root) => {
      const e = find(from, root)
      const node = [...e.childNodes].find((n) => n.nodeType === 3 && clean(n.data).includes(from))
      if (node) node.data = node.data.replace(/\s+/g, " ").replace(from, to)
      else e.textContent = norm(e).replace(from, to)
      mark(e); return e
    }
    window.rowAfter = (label, name, value) => {
      const dt = [...document.querySelectorAll("dt")].find((e) => norm(e) === label)
      const row = dt.parentElement; const n = row.cloneNode(true)
      n.querySelector("dt").textContent = name; n.querySelector("dd").textContent = value
      row.after(n); mark(n)
    }
  })
  const page = await context.newPage()
  try {
    await page.goto(URL_FE + url)
    await page.locator("main h1").first().waitFor()
    await page.waitForLoadState("networkidle")
    await prepare(page)
    await settle(page)
    if (to) await page.evaluate((t) => { const e = find(t, document.querySelector("main")); scrollTo(0, e.getBoundingClientRect().top + scrollY - 90) }, to)
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(dir, `${id}-dnes.png`) })
    await patch(page)
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(dir, `${id}-navrh.png`) })
    const zmeny = await page.evaluate(() => [...document.querySelectorAll("[data-zmena]")].map((e) => { const r = e.getBoundingClientRect(); return [r.x / innerWidth, r.y / innerHeight, r.width / innerWidth, r.height / innerHeight].map((v) => +v.toFixed(4)) }))
    console.log(id, "ok", zmeny.length)
    return [id, { velikost, zmeny }]
  } catch (e) {
    await page.screenshot({ path: path.join(dir, `${id}-chyba.png`) })
    console.log(id, e.message.split("\n").slice(0, 3).join(" | "))
    process.exitCode = 1
    return [id, null]
  } finally { await context.close() }
}
// N10 navazuje na N09. N05 a N06 nahrávají stejný výpis: druhý z nich pusťte zvlášť po obnovení dat (node demo.mjs N05).
if (!only.length) delete DEMO.N05
const chains = [["N05"], ["N06"], ["N09", "N10"], ...["N01", "N02", "N03", "N04", "N07", "N08", "N11", "N12", "N13", "N14"].map((x) => [x])]
const done = []
const queue = chains.map((c) => c.filter((id) => DEMO[id]).filter((id) => !only.length || only.includes(id)))
await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) for (const id of queue.shift()) done.push(await run(id)) }))
await browser.close()
const file = path.join(dir, "demo.json")
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}
fs.writeFileSync(file, JSON.stringify({ ...old, ...Object.fromEntries(done.filter(([, v]) => v)) }, null, 1))
