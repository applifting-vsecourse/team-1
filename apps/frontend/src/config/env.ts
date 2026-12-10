import { z } from "zod"

const envSchema = z.object({
  VITE_API_URL: z.string().url(),
  VITE_BETTER_AUTH_URL: z.string().url(),
  // Sentry (#1141): unset or empty = off.
  VITE_SENTRY_DSN: z.string().optional(),
  VITE_SENTRY_RELEASE: z.string().optional(),
  VITE_SENTRY_ENVIRONMENT: z.string().optional(),
  VITE_SENTRY_TRACES_SAMPLE_RATE: z.string().optional(),
})

type EnvSchema = z.infer<typeof envSchema>

export const env = ((): EnvSchema => {
  const parsed = envSchema.safeParse(import.meta.env)

  if (!parsed.success) {
    console.error("❌ Invalid environment variables:")
    const fieldErrors = parsed.error.flatten().fieldErrors
    Object.entries(fieldErrors).forEach(([field, errors]) => {
      errors?.forEach((error) => console.error(`  ${field}: ${error}`))
    })
    throw new Error("Invalid environment variables")
  }

  return parsed.data
})()

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
  interface ImportMetaEnv extends EnvSchema {}
}
