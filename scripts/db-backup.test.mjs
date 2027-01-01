// Runs db-backup.sh, db-restore.sh and db-restore-test.sh with a fake `docker` and the real gpg. Run: pnpm test:scripts
// The round trip against a real Postgres is manual: docs/ZALOHY.md, „Zkouška obnovy“.
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { after, before, describe, it } from "node:test"

const BACKUP = path.join(import.meta.dirname, "db-backup.sh")
const RESTORE = path.join(import.meta.dirname, "db-restore.sh")
const RESTORE_TEST = path.join(import.meta.dirname, "db-restore-test.sh")

const FAKE_DOCKER = `#!/usr/bin/env bash
echo "$*" >>"$FAKE_DIR/docker.log"
case "$*" in
  *pg_dump*) [ -z "$FAKE_DUMP_FAILS" ] || { printf 'half a du'; exit 1; }
             printf 'CREATE TABLE application ();' ;;
  *pg_restore*) cat ;;
  exec*psql*) echo "counts" ;;
  *psql*) cat >"$FAKE_DIR/applied.sql" ;;
esac
`

const hasGpg = spawnSync("gpg", ["--version"]).status === 0

describe("database backup and restore scripts", { skip: !hasGpg && "gpg not installed" }, () => {
  let dir
  let dump
  const run = (script, file, env) =>
    spawnSync("bash", [script, file], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${dir}${path.delimiter}${process.env.PATH}`,
        FAKE_DIR: dir,
        BACKUP_DATABASE_URL: "postgresql://source",
        RESTORE_DATABASE_URL: "postgresql://target",
        BACKUP_PASSPHRASE: "secret",
        ...env,
      },
    })

  before(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "db-backup-"))
    fs.writeFileSync(path.join(dir, "docker"), FAKE_DOCKER, { mode: 0o755 })
    dump = path.join(dir, "backup.dump.gpg")
  })
  after(() => fs.rmSync(dir, { recursive: true, force: true }))

  it("leaves no file behind when the dump fails", () => {
    const result = run(BACKUP, dump, { FAKE_DUMP_FAILS: "1" })
    assert.notEqual(result.status, 0)
    assert.equal(fs.existsSync(dump), false)
  })

  it("writes an encrypted dump that restores to the same content", () => {
    assert.equal(run(BACKUP, dump).status, 0)
    assert.doesNotMatch(fs.readFileSync(dump, "latin1"), /CREATE TABLE/)

    const result = run(RESTORE, dump)
    assert.equal(result.status, 0, result.stderr)
    const applied = fs.readFileSync(path.join(dir, "applied.sql"), "utf8")
    assert.equal(applied, "CREATE TABLE application ();")
  })

  it("never touches the database when the backup cannot be decrypted", () => {
    fs.rmSync(path.join(dir, "applied.sql"), { force: true })
    const result = run(RESTORE, dump, { BACKUP_PASSPHRASE: "wrong" })
    assert.notEqual(result.status, 0)
    assert.equal(fs.existsSync(path.join(dir, "applied.sql")), false)
  })

  it("tries a backup out in a new database and removes it, also after a failure", () => {
    for (const [passphrase, isRestored] of [
      ["secret", true],
      ["wrong", false],
    ]) {
      fs.rmSync(path.join(dir, "docker.log"), { force: true })
      const result = run(RESTORE_TEST, dump, { BACKUP_PASSPHRASE: passphrase })
      assert.equal(result.status === 0, isRestored, result.stderr)
      assert.equal(result.stdout.includes("counts"), isRestored)
      const calls = fs.readFileSync(path.join(dir, "docker.log"), "utf8").trim().split("\n")
      const name = /^run -d --name (\S+)/.exec(calls[0])[1]
      assert.equal(calls.at(-1), `rm -fv ${name}`)
    }
  })
})
