import { ChildProcess, spawn } from "node:child_process"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { pipeline } from "node:stream/promises"
import { backupObjectKeys, BackupTarget } from "./backup-target"

const TIMEOUT_MS = 10 * 60_000
const CURL_HTTP_ERROR = 22
// Shared by all runs: gpg starts one agent per home, and a new home each time would leave its dead
// agent behind as a zombie.
const GPG_HOME = path.join(os.tmpdir(), "togena-gnupg")

/** Its message names only the program: stderr can hold the address and user of the database. */
export class BackupCommandError extends Error {
  constructor(
    readonly command: string,
    readonly exitCode: number | null,
    readonly stderr: string,
  ) {
    super(`${command} failed (exit code ${exitCode ?? "none"})`)
  }
}

/** Dumps, encrypts and uploads the database. The unencrypted dump never touches the disk. */
export async function backUpDatabase(target: BackupTarget, now = new Date()): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "togena-backup-"))
  try {
    const file = path.join(dir, "backup.dump.gpg")
    await dumpEncrypted(target, file)
    const { recent, daily } = backupObjectKeys(now)
    await upload(target, file, recent)
    if (!(await exists(target, daily))) await upload(target, file, daily)
    return recent
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function dumpEncrypted(target: BackupTarget, file: string): Promise<void> {
  await mkdir(GPG_HOME, { recursive: true, mode: 0o700 })
  // The connection goes in the environment and the passphrase through a pipe: arguments show in `ps`.
  const dump = start(
    "pg_dump",
    ["--format=custom", "--no-owner", "--no-privileges"],
    target.connection,
  )
  const encrypt = start(
    "gpg",
    [
      ...[
        "--batch",
        "--quiet",
        "--no-symkey-cache",
        "--homedir",
        GPG_HOME,
        "--pinentry-mode",
        "loopback",
      ],
      ...["--passphrase-fd", "3", "--symmetric", "--cipher-algo", "AES256", "--output", file],
    ],
    {},
    target.passphrase,
  )
  // The error of the broken pipe only follows from one of the programs failing, which says more.
  void pipeline(dump.child.stdout!, encrypt.child.stdin!).catch(() => undefined)
  // Both have to end before the folder goes; gpg first, its failure breaks pg_dump's pipe.
  const results = await Promise.allSettled([encrypt.done, dump.done])
  const failure = results.find((result) => result.status === "rejected")
  if (failure) throw failure.reason
}

async function upload(target: BackupTarget, file: string, key: string): Promise<void> {
  await curl(target, key, ["--upload-file", file])
}

async function exists(target: BackupTarget, key: string): Promise<boolean> {
  try {
    await curl(target, key, ["--head"])
    return true
  } catch (error) {
    // Any HTTP error counts as missing: uploading the daily backup again does no harm.
    if (error instanceof BackupCommandError && error.exitCode === CURL_HTTP_ERROR) return false
    throw error
  }
}

async function curl(target: BackupTarget, key: string, args: string[]): Promise<void> {
  const { child, done } = start("curl", [
    ...["--config", "-", "--fail", "--silent", "--show-error", "--output", "/dev/null"],
    ...["--retry", "2", "--max-time", "300", "--aws-sigv4", `aws:amz:${target.region}:s3`],
    ...args,
    `${target.bucketUrl}/${key}`,
  ])
  child.stdin!.on("error", () => undefined)
  child.stdin!.end(`user = "${target.accessKeyId}:${target.secretAccessKey}"\n`)
  child.stdout!.resume()
  await done
}

function start(
  command: string,
  args: string[],
  env: Record<string, string> = {},
  fd3?: string,
): { child: ChildProcess; done: Promise<void> } {
  const child = spawn(command, args, {
    // Not the whole environment: it holds the other secrets of the app.
    env: { PATH: process.env.PATH, LC_ALL: "C", ...env },
    stdio: ["pipe", "pipe", "pipe", ...(fd3 === undefined ? [] : (["pipe"] as const))],
    timeout: TIMEOUT_MS,
  })
  if (fd3 !== undefined) {
    const pipe = child.stdio[3] as NodeJS.WritableStream
    pipe.on("error", () => undefined)
    pipe.end(fd3)
  }
  let stderr = ""
  child.stderr!.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString()).slice(-2_000)
  })
  const done = new Promise<void>((resolve, reject) => {
    child.once("error", (error) => reject(new BackupCommandError(command, null, error.message)))
    child.once("close", (code) => {
      if (code === 0) resolve()
      else reject(new BackupCommandError(command, code, stderr.trim()))
    })
  })
  return { child, done }
}
