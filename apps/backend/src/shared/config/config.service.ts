import { Env } from "@applifting-io/nestjs-decorated-config"
import { Injectable } from "@nestjs/common"
import {
  IsBoolean,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsSemVer,
  IsUrl,
  Matches,
} from "class-validator"

/**
 * A config class that is populated from environment variables and enable the use of validation decorators.
 */
@Injectable()
export class Config {
  // basic info
  readonly name: string = "Togena backend"
  readonly description: string =
    "Backend for Togena, a registration platform for multi-term camps and events. 4IT580 team project."

  @IsSemVer()
  readonly version: string = "0.1.0"

  @Env<string>("CI_COMMIT_SHA", { expose: true })
  @IsOptional()
  readonly gitCommitSha?: string

  // Pin to the original rollout across all replicas and later releases.
  @Env("FREE_FIRST_EVENT_FROM", { defaultValue: "2026-12-21T07:50:00.000Z" })
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/T.*Z$/)
  readonly freeFirstEventFrom!: string

  // Fictitious account of the platform operator, printed on the fee invoice and in its QR payment.
  @Env("TOGENA_BANK_ACCOUNT", { defaultValue: "2701234567/2010" })
  @Matches(/^(?:\d{1,6}-)?\d{1,10}\/\d{4}$/)
  readonly togenaBankAccount!: string

  @Env<string>("BETTER_AUTH_SECRET")
  @IsNotEmpty()
  readonly betterAuthSecret!: string

  @Env("SUPERADMIN_EMAIL")
  @IsOptional()
  readonly superadminEmail?: string

  @Env("SUPERADMIN_PASSWORD")
  @IsOptional()
  readonly superadminPassword?: string

  @Env("NODE_ENV", { expose: true })
  @IsOptional()
  readonly nodeEnv?: string

  @Env("BACKEND_URL", {
    defaultValue: "http://localhost:4050",
    expose: true,
    removeTrailingSlash: true,
  })
  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  readonly backendUrl!: string

  @Env("FRONTEND_URL", {
    defaultValue: "http://localhost:3050",
    expose: true,
    removeTrailingSlash: true,
  })
  @IsUrl({ require_tld: false })
  @IsNotEmpty()
  readonly frontendUrl!: string

  @Env("FRONTEND_RESET_PASSWORD_ROUTE", {
    defaultValue: "reset-password",
    expose: true,
  })
  @IsNotEmpty()
  readonly frontendResetPasswordUrl!: string

  @Env("PORT", { expose: true, defaultValue: 4050 })
  readonly port!: number

  @Env("RESEND_API_KEY")
  @IsOptional()
  readonly resendApiKey?: string

  @Env("RESEND_WEBHOOK_SECRET")
  @IsOptional()
  readonly resendWebhookSecret?: string

  @Env("EMAIL_FROM", {
    expose: true,
    defaultValue: "Togena <onboarding@resend.dev>",
  })
  @IsNotEmpty()
  readonly emailFrom!: string

  // Development only: the console mailer fails every send, as during a provider outage (#737).
  // Has no effect with Resend or SMTP.
  @Env("EMAIL_SIMULATE_FAILURE", { expose: true, defaultValue: false })
  @IsBoolean()
  readonly emailSimulateFailure!: boolean

  @Env("SMTP_HOST", { expose: true })
  @IsOptional()
  readonly smtpHost?: string

  @Env("SMTP_SECURE", { expose: true, defaultValue: true })
  @IsBoolean()
  readonly smtpSecure!: boolean

  @Env("SMTP_PORT", { expose: true, defaultValue: 465 })
  readonly smtpPort!: number

  @Env("SMTP_USERNAME", { expose: true })
  @IsOptional()
  readonly smtpUsername?: string

  @Env("SMTP_PASSWORD")
  @IsOptional()
  readonly smtpPassword?: string

  // Rate limits of sign-in and the public application (#294). Off only where one
  // address sends many requests on purpose: E2E and most integration tests.
  // The default is the string "true": the config library compares the raw value with it, so a
  // boolean `true` would read as off when the variable is not set (as on the deployment).
  @Env("RATE_LIMIT_ENABLED", { expose: true, defaultValue: "true" })
  @IsBoolean()
  readonly rateLimitEnabled!: boolean

  // How often paid applications of finished terms are archived (US-109); 0 = off.
  @Env("APPLICATION_ARCHIVE_INTERVAL_MS", { expose: true, defaultValue: 3_600_000 })
  readonly applicationArchiveIntervalMs!: number

  // How often waitlisted applications of started terms are cancelled (US-106); 0 = off.
  @Env("WAITLIST_EXPIRY_INTERVAL_MS", { expose: true, defaultValue: 3_600_000 })
  readonly waitlistExpiryIntervalMs!: number

  // How often the automatic payment reminders are sent (D-325); 0 = off.
  @Env("PAYMENT_REMINDER_INTERVAL_MS", { expose: true, defaultValue: 3_600_000 })
  readonly paymentReminderIntervalMs!: number

  // Heartbeat of the waitlist expiry job (docs/MONITORING.md): pinged after every run,
  // `/fail` appended after a failed one. Unset or empty = no pings (dev, tests); not validated
  // as a URL because the deploy image sets it to "" when the secret is missing.
  @Env("WAITLIST_EXPIRY_HEARTBEAT_URL")
  @IsOptional()
  readonly waitlistExpiryHeartbeatUrl?: string

  // How often the e-mail queue retries failed sends and picks up leftovers (#737); 0 = off.
  // New jobs are sent right after the action that added them, whatever this says.
  @Env("EMAIL_QUEUE_INTERVAL_MS", { expose: true, defaultValue: 30_000 })
  readonly emailQueueIntervalMs!: number

  // Staging only (#907): the seed adds the stress data set of #531. Off unless set.
  @Env("STRESS_DATA_ENABLED", { expose: true, defaultValue: false })
  @IsBoolean()
  readonly stressDataEnabled!: boolean

  // Staging and demo only (US-115): lets a participant simulate paying a debt. Off unless set.
  @Env("PAYMENT_SIMULATION_ENABLED", { expose: true, defaultValue: false })
  @IsBoolean()
  readonly paymentSimulationEnabled!: boolean

  // Staging and demo without a sender domain: lets an organizer skip the e-mail verification
  // link after registering. Off unless set to true (deploy.yml for the school demo); never on
  // where real e-mails go out, or anyone could register a foreign address as verified.
  @Env("EMAIL_VERIFICATION_BYPASS_ENABLED", { expose: true, defaultValue: false })
  @IsBoolean()
  readonly emailVerificationBypassEnabled!: boolean

  // Database backups (docs/ZALOHY.md). All five empty = off; empty strings because the deploy
  // image sets them to "" when the secret is missing.
  @Env("BACKUP_PUBLIC_KEY", { defaultValue: "" })
  readonly backupPublicKey!: string

  @Env("BACKUP_S3_ENDPOINT", { defaultValue: "" })
  readonly backupS3Endpoint!: string

  @Env("BACKUP_S3_BUCKET", { defaultValue: "" })
  readonly backupS3Bucket!: string

  @Env("BACKUP_S3_ACCESS_KEY_ID", { defaultValue: "" })
  readonly backupS3AccessKeyId!: string

  @Env("BACKUP_S3_SECRET_ACCESS_KEY", { defaultValue: "" })
  readonly backupS3SecretAccessKey!: string

  // Pinged after every backup, `/fail` after a failed one (docs/MONITORING.md).
  @Env("BACKUP_HEARTBEAT_URL", { defaultValue: "" })
  readonly backupHeartbeatUrl!: string
}
