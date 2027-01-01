// Prohlížeč pro agenta, který úkol prochází „naslepo“. Relace drží otevřenou stránku, každý
// příkaz se zapíše do out/pruchody/<relace>/zaznam.jsonl, takže kroky počítá stroj, ne agent.
//   node pruchod.mjs start <úloha>-<běh>               např. P1-a; displej, účet a adresu bere z ulohy.json
//     (jiná relace: --velikost mobil|desktop --adresa /cesta [--ucet organizator|zatez])
//   node pruchod.mjs <relace> vidim                    snímek toho, co je na displeji + popis prvků
//   node pruchod.mjs <relace> klik <ref> | pis <ref> <text> | klavesa <Enter|Tab|…>
//   node pruchod.mjs <relace> text <text do prvku s fokusem> | soubor <ref tlačítka> <cesta k souboru>
//   node pruchod.mjs <relace> posun <px> | zpet | obnov | mysl "<co si myslím, kde váhám>"
//   node pruchod.mjs <relace> konec "<výsledek>"
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { chromium, HERE, newContext, signIn, URL_FE } from "./lib.mjs"

const [first, second, ...rest] = process.argv.slice(2)
const dirOf = (s) => path.join(HERE, "out/pruchody", s)
const uloha = JSON.parse(fs.readFileSync(path.join(HERE, "ulohy.json"), "utf8"))[second?.split("-")[0]] ?? {}
const opt = (name, def) => {
  const i = rest.indexOf(`--${name}`)
  return i < 0 ? (uloha[name] ?? def) : rest[i + 1]
}

if (first === "start" || first === "_drzi") {
  if (!/^[\w-]+$/.test(second ?? "")) throw new Error("Název relace: písmena, číslice, pomlčka.")
  const dir = dirOf(second)
  if (first === "start") {
    if (fs.existsSync(dir)) throw new Error(`Relace ${second} už existuje, zvolte jiný název.`)
    fs.mkdirSync(dir, { recursive: true })
    const log = fs.openSync(path.join(dir, "relace.log"), "w")
    spawn(process.execPath, [import.meta.filename, "_drzi", second, ...rest], { detached: true, stdio: ["ignore", log, log] }).unref()
    for (let i = 0; i < 40 && !fs.existsSync(path.join(dir, "port")); i++) await new Promise((r) => setTimeout(r, 500))
    if (!fs.existsSync(path.join(dir, "port"))) throw new Error(fs.readFileSync(path.join(dir, "relace.log"), "utf8"))
    console.log(await send(second, ["vidim"]))
  } else await hold(second, dir)
} else console.log(await send(first, [second, ...rest]))

async function send(session, command) {
  const port = fs.readFileSync(path.join(dirOf(session), "port"), "utf8")
  const res = await fetch(`http://127.0.0.1:${port}`, { method: "POST", body: JSON.stringify(command) })
  const text = await res.text()
  if (!res.ok) process.exitCode = 1
  return text
}

async function hold(session, dir) {
  const browser = await chromium.launch()
  const context = await newContext(browser, opt("velikost", "desktop"))
  if (opt("ucet")) await signIn(context, opt("ucet"))
  let page = await context.newPage()
  context.on("page", (p) => (page = p)) // odkaz do nové karty: dál se pracuje v ní
  await page.goto(URL_FE + opt("adresa", "/"))
  const started = Date.now()
  let n = 0
  const write = (row) => fs.appendFileSync(path.join(dir, "zaznam.jsonl"), JSON.stringify(row) + "\n")
  const settle = async () => {
    await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {})
    await page.waitForTimeout(300)
  }
  const see = async () => {
    const file = path.join(dir, `${String(++n).padStart(3, "0")}.png`)
    await page.screenshot({ path: file })
    return `Snímek: ${file}\nPrvky (ref v závorkách, i mimo displej):\n${await page.ariaSnapshot({ mode: "ai" })}`
  }
  const target = (ref) => page.locator(`aria-ref=${ref}`)
  const actions = {
    vidim: async () => {},
    klik: async (ref) => target(ref).click(),
    pis: async (ref, ...text) => target(ref).fill(text.join(" ")),
    text: async (...text) => page.keyboard.type(text.join(" ")),
    soubor: async (ref, file) => {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), target(ref).click()])
      await chooser.setFiles(path.resolve(HERE, file))
    },
    klavesa: async (key) => page.keyboard.press(key),
    posun: async (px) => page.mouse.wheel(0, Number(px)),
    zpet: async () => page.goBack(),
    obnov: async () => page.reload(),
    mysl: async () => {},
    konec: async () => {},
  }
  const server = http.createServer(async (req, res) => {
    let body = ""
    for await (const chunk of req) body += chunk
    const [name, ...args] = JSON.parse(body)
    let error
    let label
    try {
      if (!actions[name]) throw new Error(`Neznámý příkaz ${name}`)
      if (name === "klik" || name === "pis")
        label = await target(args[0]).evaluate((e) => (e.getAttribute("aria-label") || e.innerText || e.getAttribute("name") || e.tagName).slice(0, 80))
      await actions[name](...args)
      if (!["mysl", "vidim"].includes(name)) await settle()
    } catch (e) {
      error = e.message.split("\n")[0]
    }
    const out = error || ["mysl", "konec"].includes(name) ? "" : await see().catch((e) => e.message)
    write({ cas: Date.now() - started, prikaz: name, args, prvek: label, adresa: page.url().replace(URL_FE, ""), chyba: error })
    res.statusCode = error ? 400 : 200
    res.end(error ? `CHYBA: ${error}` : out || "ok")
    if (name === "konec") {
      server.close()
      await browser.close()
    }
  })
  await settle() // první snímek až po načtení, jinak je prázdný
  server.listen(0, "127.0.0.1", () => fs.writeFileSync(path.join(dir, "port"), String(server.address().port)))
}
