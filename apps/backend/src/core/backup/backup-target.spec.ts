import { backupObjectKeys, backupTarget, connectionEnv, s3Region } from "./backup-target"

const settings = {
  databaseUrl: "postgresql://togena:p%40ss@db:5432/togena?schema=public",
  publicKey: "a2V5",
  endpoint: "https://s3.eu-central-003.backblazeb2.com/",
  bucket: "zalohy",
  accessKeyId: "id",
  secretAccessKey: "key",
}

describe("backupTarget", () => {
  it("is off when nothing is set", () => {
    expect(backupTarget({ databaseUrl: settings.databaseUrl, publicKey: "" })).toBeNull()
  })

  it("refuses half-filled settings", () => {
    expect(() => backupTarget({ ...settings, bucket: "" })).toThrow("incomplete")
  })

  it("builds the bucket address and region from the endpoint", () => {
    expect(backupTarget(settings)).toMatchObject({
      publicKey: Buffer.from("key"),
      bucketUrl: "https://s3.eu-central-003.backblazeb2.com/zalohy",
      region: "eu-central-003",
    })
  })
})

describe("connectionEnv", () => {
  it("decodes the password and drops the parameters of Prisma", () => {
    expect(connectionEnv(settings.databaseUrl)).toEqual({
      PGHOST: "db",
      PGPORT: "5432",
      PGUSER: "togena",
      PGPASSWORD: "p@ss",
      PGDATABASE: "togena",
    })
  })

  it("keeps the TLS mode", () => {
    expect(connectionEnv("postgresql://u:p@db/togena?sslmode=require")).toMatchObject({
      PGPORT: "5432",
      PGSSLMODE: "require",
    })
  })
})

it("falls back to a default region for another address", () => {
  expect(s3Region("http://localhost:9090")).toBe("us-east-1")
})

it("names the recent backup by time and the daily one by date, both in UTC", () => {
  expect(backupObjectKeys(new Date("2026-12-31T23:59:58.123Z"))).toEqual({
    recent: "recent/togena-2026-12-31T235958Z.dump.gpg",
    daily: "daily/togena-2026-12-31.dump.gpg",
  })
})
