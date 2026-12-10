import { EmailService } from "@/core/email/interfaces/email-service.interface"
import { toLocale } from "@/core/email/locale"
import { renderEmail } from "@/core/email/render"
import { ChangeEmail, changeEmailSubject } from "@/core/email/templates/change-email"
import { ResetPassword, resetPasswordSubject } from "@/core/email/templates/reset-password"
import { VerifyEmail, verifyEmailSubject } from "@/core/email/templates/verify-email"
import { PrismaService } from "@/core/prisma/prisma.service"
import { betterAuthCoreConfig } from "@/shared/auth/config/better-auth.config"
import { decidePasswordResetCompletion } from "@/shared/auth/domain/password-reset"
import { emailChangeHooks } from "@/shared/auth/email-change/email-change-hooks"
import { verificationDelivery } from "@/shared/auth/email-change/verification-delivery"
import { createEmailVerificationBypassPlugin } from "@/shared/auth/email-verification-bypass/email-verification-bypass.plugin"
import { EMAIL_VERIFICATION_TTL_SECONDS } from "@/shared/auth/email-verification-ttl"
import { createMagicLinkPlugin } from "@/shared/auth/magic-link/magic-link.plugin"
import {
  hashPasswordResetIdentifier,
  PASSWORD_RESET_RAW_PREFIX,
  passwordResetFailureReason,
} from "@/shared/auth/password-reset/password-reset"
import { AuthUserRepository } from "@/shared/auth/repositories/auth-user.repository"
import { Config } from "@/shared/config/config.service"
import { AUTH_RATE_LIMIT_RULES } from "@/shared/rate-limit/rate-limits"
import { TRUSTED_PROXIES } from "@/shared/rate-limit/trusted-proxies"
import { Inject, Logger, Provider } from "@nestjs/common"
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"

const logger = new Logger("BetterAuth")

const createAuth = (
  prismaService: PrismaService,
  config: Config,
  emailProvider: EmailService,
  authUsers: AuthUserRepository,
  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
) =>
  betterAuth({
    // Without this better-auth can only guess its own URL from the request,
    // which breaks callbacks and links built outside a request (e.g. the seed).
    baseURL: config.backendUrl,
    database: prismaAdapter(prismaService, {
      provider: "postgresql",
    }),
    // If change (setup) affects database, must be in core config, in order to be able to run migrations.
    // Spread first: anything below extends it. Spread last, it replaced the whole
    // `emailAndPassword` object and silently dropped `sendResetPassword`.
    ...betterAuthCoreConfig,
    verification: {
      storeIdentifier: {
        default: "plain",
        overrides: { [PASSWORD_RESET_RAW_PREFIX]: { hash: hashPasswordResetIdentifier } },
      },
    },
    databaseHooks: {
      verification: {
        create: {
          before: async (verification, context) => {
            if (context?.path !== "/request-password-reset") return
            // BetterAuth keeps the same response when this hook vetoes a token.
            if (!(await authUsers.isOrganizer(verification.value))) return false
          },
        },
      },
      user: {
        create: {
          before: async (user, context) => {
            if (context?.path !== "/sign-up/email") return
            const preferred = context.request?.headers.get("accept-language")?.split(",")[0]
            return { data: { ...user, locale: toLocale(preferred) } }
          },
        },
      },
    },
    emailAndPassword: {
      ...betterAuthCoreConfig.emailAndPassword,
      enabled: true,
      // Public sign-up creates only organizers (the accountType field is
      // server-owned). Participants still come from a submitted application.
      disableSignUp: false,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await authUsers.savePasswordResetCompletion(decidePasswordResetCompletion(user))
      },
      sendResetPassword: ({ user, url, token }) => {
        const callback = new URL(url)
        // The destination belongs to Togena, independently of the caller's redirectTo.
        callback.searchParams.set(
          "callbackURL",
          `${config.frontendUrl}/${config.frontendResetPasswordUrl}`,
        )
        // Wait neither for rendering nor the provider: delivery is only attempted for an account.
        void (async () => {
          try {
            const locale = await authUsers.findEmailLocale(user.id)
            const html = await renderEmail(ResetPassword, {
              username: user.name,
              url: callback.toString(),
              locale,
            })
            await emailProvider.sendEmail(user.email, resetPasswordSubject(locale), html)
          } catch (error) {
            logger.error(
              `Password reset e-mail delivery failed for user ${user.id}: ${passwordResetFailureReason(error, token)}`,
            )
          }
        })()
        return Promise.resolve()
      },
    },
    // Sliding session: it ends after 7 days without a visit and is extended at
    // most once a day while in use. Sessions signed in without "remember me"
    // last only 24 h and are never extended, so sign-in always remembers.
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    trustedOrigins: [config.frontendUrl],
    // #294: BetterAuth's defaults (e.g. 3 sign-ins in 10 s) plus our own rules,
    // on in every environment unless RATE_LIMIT_ENABLED=false. Over the limit it
    // answers 429; the frontend translates it as TOO_MANY_REQUESTS.
    rateLimit: {
      enabled: config.rateLimitEnabled,
      customRules: AUTH_RATE_LIMIT_RULES,
    },
    // The client is the rightmost X-Forwarded-For address that is not our proxy.
    // Without trusted proxies BetterAuth ignores a header with several addresses,
    // which on staging (Traefik appends the client) would switch the limit off.
    advanced: {
      ipAddress: { trustedProxies: [...TRUSTED_PROXIES] },
    },
    // A new address is applied only after the link sent to it is clicked (US-125); the
    // old one keeps working until then. The link is a signed token valid for one hour.
    user: {
      ...betterAuthCoreConfig.user,
      changeEmail: { enabled: true },
    },
    emailVerification: {
      expiresIn: EMAIL_VERIFICATION_TTL_SECONDS,
      autoSignInAfterVerification: true,
      // The applications module moves the contact e-mail of the account's applications (PO, #218).
      afterEmailVerification: async (user) => {
        await emailChangeHooks.publish({ id: user.id, email: user.email })
      },
      sendVerificationEmail: async ({ user, url }) => {
        try {
          const locale = await authUsers.findEmailLocale(user.id)
          // For an e-mail change BetterAuth hands over the user with the NEW address,
          // while the stored one is still the current address.
          const storedEmail = await authUsers.findEmail(user.id)
          if (storedEmail && storedEmail !== user.email) {
            const changeHtml = await renderEmail(ChangeEmail, {
              url,
              locale,
              currentEmail: storedEmail,
              newEmail: user.email,
            })
            await emailProvider.sendEmail(user.email, changeEmailSubject(locale), changeHtml)
            return
          }
          const html = await renderEmail(VerifyEmail, { url, locale })
          await emailProvider.sendEmail(user.email, verifyEmailSubject(locale), html)
        } catch (error) {
          // BetterAuth swallows this error; the e-mail change request reads the flag.
          const delivery = verificationDelivery.getStore()
          if (delivery) delivery.isFailed = true
          throw error
        }
      },
      sendOnSignUp: true,
    },
    plugins: [
      ...(betterAuthCoreConfig.plugins ?? []),
      createMagicLinkPlugin(config, emailProvider),
      createEmailVerificationBypassPlugin(config),
    ],
  })

export type BetterAuth = ReturnType<typeof createAuth>

export const betterAuthProvider: Provider = {
  provide: "BetterAuth",
  useFactory: (
    prismaService: PrismaService,
    config: Config,
    emailProvider: EmailService,
    authUsers: AuthUserRepository,
  ) => createAuth(prismaService, config, emailProvider, authUsers),
  inject: [PrismaService, Config, "EmailService", AuthUserRepository],
}

export const InjectBetterAuth = Inject("BetterAuth")
