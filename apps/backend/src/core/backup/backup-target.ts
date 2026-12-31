export type BackupTarget = {
  connection: Record<string, string>
  publicKey: Buffer
  /** `<endpoint>/<bucket>`, path-style. */
  bucketUrl: string
  region: string
  accessKeyId: string
  secretAccessKey: string
}

export type BackupSettings = {
  databaseUrl?: string
  /** OpenPGP public key in Base64. */
  publicKey?: string
  endpoint?: string
  bucket?: string
  accessKeyId?: string
  secretAccessKey?: string
}

/** `null` = backups are off. Half-filled settings are a mistake worth failing on, not "off". */
export function backupTarget(settings: BackupSettings): BackupTarget | null {
  const { databaseUrl, publicKey, endpoint, bucket, accessKeyId, secretAccessKey } = settings
  if (!publicKey && !endpoint && !bucket && !accessKeyId && !secretAccessKey) return null
  if (!databaseUrl || !publicKey || !endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    throw new Error("Database backup settings are incomplete")
  }
  return {
    connection: connectionEnv(databaseUrl),
    publicKey: Buffer.from(publicKey, "base64"),
    bucketUrl: `${endpoint.replace(/\/+$/, "")}/${bucket}`,
    region: s3Region(endpoint),
    accessKeyId,
    secretAccessKey,
  }
}

/** The URL as libpq variables: Prisma's own parameters (`schema`) make pg_dump refuse the URL. */
export function connectionEnv(databaseUrl: string): Record<string, string> {
  const url = new URL(databaseUrl)
  const sslMode = url.searchParams.get("sslmode")
  return {
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    ...(sslMode && { PGSSLMODE: sslMode }),
  }
}

/** `s3.eu-central-003.backblazeb2.com` → `eu-central-003`. */
export function s3Region(endpoint: string): string {
  return /^s3\.([a-z0-9-]+)\./.exec(new URL(endpoint).hostname)?.[1] ?? "us-east-1"
}

/** `recent/` is kept for 3 days and `daily/` for 30 by the rules of the bucket. */
export function backupObjectKeys(now: Date): { recent: string; daily: string } {
  const iso = now.toISOString()
  const time = iso.slice(0, 19).replace(/:/g, "")
  return {
    recent: `recent/togena-${time}Z.dump.gpg`,
    daily: `daily/togena-${iso.slice(0, 10)}.dump.gpg`,
  }
}
