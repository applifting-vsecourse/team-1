import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { BackupTarget } from "./backup-target"
import { backUpDatabase } from "./database-backup"

const target: BackupTarget = {
  connection: { PGHOST: "db", PGPASSWORD: "db-password" },
  publicKey: Buffer.from("public-key"),
  bucketUrl: "https://s3.example.com/zalohy",
  region: "eu-central-003",
  accessKeyId: "id",
  secretAccessKey: "bucket-key",
}
const now = new Date("2026-12-31T10:00:00Z")

/** Runs the real pipeline against stand-ins of pg_dump, gpg and curl on PATH. */
describe("backUpDatabase", () => {
  const originalPath = process.env.PATH
  let dir: string
  const install = (name: string, script: string): void =>
    fs.writeFileSync(path.join(dir, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 })
  const calls = (): string[] =>
    fs.readFileSync(path.join(dir, "curl.log"), "utf8").trim().split("\n")

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "backup-spec-"))
    process.env.PATH = `${dir}${path.delimiter}${originalPath}`
    install("pg_dump", "printf dump")
    install(
      "gpg",
      'while [ "$1" != --recipient-file ]; do shift; done\n{ cat "$2"; printf ":"; cat; } > "$5"',
    )
    install(
      "curl",
      `cat > ${dir}/config\necho "$@" >> ${dir}/curl.log
case "$*" in
  *--head*) [ -f ${dir}/has-daily ] || exit 22 ;;
  *) while [ "$1" != --upload-file ]; do shift; done; cp "$2" ${dir}/uploaded ;;
esac`,
    )
  })

  afterEach(() => {
    process.env.PATH = originalPath
    fs.rmSync(dir, { recursive: true, force: true })
  })

  it("uploads the encrypted dump as the recent and the first daily backup", async () => {
    await expect(backUpDatabase(target, now)).resolves.toBe(
      "recent/togena-2026-12-31T100000Z.dump.gpg",
    )

    expect(fs.readFileSync(path.join(dir, "uploaded"), "utf8")).toBe("public-key:dump")
    expect(calls().map((call) => call.split("/zalohy/")[1])).toEqual([
      "recent/togena-2026-12-31T100000Z.dump.gpg",
      "daily/togena-2026-12-31.dump.gpg",
      "daily/togena-2026-12-31.dump.gpg",
    ])
  })

  it("keeps the daily backup that is already there", async () => {
    fs.writeFileSync(path.join(dir, "has-daily"), "")
    await backUpDatabase(target, now)

    expect(calls().filter((call) => call.includes("--upload-file"))).toHaveLength(1)
  })

  it("passes the bucket key outside the arguments", async () => {
    await backUpDatabase(target, now)

    expect(calls().join()).not.toContain("bucket-key")
    expect(fs.readFileSync(path.join(dir, "config"), "utf8")).toBe('user = "id:bucket-key"\n')
  })

  it("uploads nothing when the dump fails, and keeps the details out of the message", async () => {
    install("pg_dump", "printf half; echo 'connection to host db failed' >&2; exit 1")

    await expect(backUpDatabase(target, now)).rejects.toMatchObject({
      message: "pg_dump failed (exit code 1)",
      stderr: "connection to host db failed",
    })
    expect(fs.existsSync(path.join(dir, "curl.log"))).toBe(false)
  })

  it("reports a failed upload", async () => {
    install("curl", "cat > /dev/null; exit 7")

    await expect(backUpDatabase(target, now)).rejects.toThrow("curl failed (exit code 7)")
  })

  it("reports a program missing from the image", async () => {
    process.env.PATH = "/nonexistent"

    await expect(backUpDatabase(target, now)).rejects.toThrow("gpg failed")
  })
})
