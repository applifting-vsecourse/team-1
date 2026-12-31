// Izolovaná aplikace pro UX audit: vlastní databáze a porty, žádné skutečné e-maily.
//   node server.mjs --build   sestaví aktuální checkout, naplní vzorovou databázi a spustí aplikaci
//   node server.mjs           obnoví data ze vzoru (vteřiny) a spustí stejné sestavení
// Ctrl+C / SIGTERM zastaví backend i frontend.
import { execFileSync, spawn } from "node:child_process"
import { createRequire } from "node:module"
import fs from "node:fs"
import path from "node:path"
import { API, BACKEND_PORT, FRONTEND_PORT, HERE, REPO, URL_FE } from "./lib.mjs"

const e2e = createRequire(path.join(REPO, "apps/e2e/package.json"))
const pg = e2e("pg")
const backend = path.join(REPO, "apps/backend")
const fileEnv = e2e("dotenv").parse(fs.readFileSync(path.join(backend, ".env")))
const LIVE = "togena_uxaudit"
const TEMPLATE = "togena_uxaudit_vzor"
const dbUrl = (name) => {
  const url = new URL(fileEnv.DATABASE_URL)
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Jen lokální Postgres.")
  url.pathname = `/${name}`
  return url.toString()
}
const env = (name) => ({
  ...fileEnv,
  ...process.env,
  DATABASE_URL: dbUrl(name),
  PORT: String(BACKEND_PORT),
  BACKEND_URL: `http://localhost:${BACKEND_PORT}`,
  FRONTEND_URL: URL_FE,
  NODE_ENV: "development", // zátěžový seed se pod "test" nepustí
  STRESS_DATA_ENABLED: "true",
  RATE_LIMIT_ENABLED: "false",
  // Prázdné = e-maily jdou jen do konzole.
  RESEND_API_KEY: "", SMTP_HOST: "", SMTP_USERNAME: "", SMTP_PASSWORD: "",
})
const sql = async (name, ...queries) => {
  const client = new pg.Client({ connectionString: dbUrl(name) })
  await client.connect()
  try {
    let last
    for (const q of queries) last = await client.query(q)
    return last
  } finally {
    await client.end()
  }
}
const buildDir = path.join(HERE, "out/frontend")

if (process.argv.includes("--build")) {
  // Backend s daty a frontend na sobě nezávisí, běží souběžně.
  const shell = (cmd, e, cwd) => new Promise((ok, fail) => {
    spawn(cmd, { cwd, env: e, stdio: "inherit", shell: true })
      .on("exit", (code) => (code ? fail(new Error(`${cmd}: ${code}`)) : ok()))
  })
  await Promise.all([
    (async () => {
      await shell("pnpm build", env(TEMPLATE), backend)
      await sql("postgres", `DROP DATABASE IF EXISTS "${TEMPLATE}" WITH (FORCE)`, `CREATE DATABASE "${TEMPLATE}"`)
      await shell("npx prisma migrate deploy && node dist/scripts/seed/seed.script.js", env(TEMPLATE), backend)
      await sql(TEMPLATE, fs.readFileSync(path.join(HERE, "data.sql"), "utf8"))
    })(),
    shell(`pnpm --filter frontend exec vite build --emptyOutDir --outDir "${buildDir}"`, {
      ...process.env,
      VITE_API_URL: API,
      VITE_BETTER_AUTH_URL: `http://localhost:${BACKEND_PORT}`,
    }, REPO),
  ])
  const git = (...a) => execFileSync("git", a, { cwd: REPO, encoding: "utf8" }).trim()
  fs.writeFileSync(path.join(HERE, "out/verze.json"), JSON.stringify({
    commit: git("rev-parse", "HEAD"), zmeny: git("status", "--short", "-uno"), cas: new Date().toISOString(),
  }, null, 2))
}
await sql("postgres", `DROP DATABASE IF EXISTS "${LIVE}" WITH (FORCE)`, `CREATE DATABASE "${LIVE}" TEMPLATE "${TEMPLATE}"`)

const log = fs.openSync(path.join(HERE, "out/backend.log"), "w")
const children = [
  spawn("node", ["dist/main.js"], { cwd: backend, env: env(LIVE), stdio: ["ignore", log, log] }),
  spawn("node_modules/.bin/vite", ["preview", "--outDir", buildDir, "--port", String(FRONTEND_PORT), "--strictPort"],
    { cwd: path.join(REPO, "apps/frontend"), stdio: ["ignore", "ignore", "inherit"] }),
]
let stopping = false
const stop = (code = 0) => {
  if (stopping) return
  stopping = true
  for (const c of children) c.kill("SIGTERM")
  process.exitCode = code
}
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => stop())
for (const c of children) c.on("exit", () => stop(1))
for (let i = 0; i < 60 && !stopping; i++) {
  const ok = await Promise.all([`${API}/health`, URL_FE].map((u) => fetch(u).then((r) => r.ok, () => false)))
  if (ok.every(Boolean)) { console.log(`PŘIPRAVENO ${URL_FE}`); break }
  await new Promise((r) => setTimeout(r, 1000))
}
