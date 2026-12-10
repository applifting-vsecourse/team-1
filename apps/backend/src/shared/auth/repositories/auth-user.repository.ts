import { DEFAULT_LOCALE, Locale } from "@/core/email/locale"
import { PrismaService } from "@/core/prisma/prisma.service"
import {
  PASSWORD_RESET_HASH_PREFIX,
  PASSWORD_RESET_RAW_PREFIX,
} from "@/shared/auth/password-reset/password-reset"
import { Injectable } from "@nestjs/common"

/** What the auth setup itself needs to read about a user (BetterAuth hooks run outside any module). */
@Injectable()
export class AuthUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  async isOrganizer(userId: string): Promise<boolean> {
    return Boolean(
      await this.prisma.user.findUnique({
        where: { id: userId, accountType: "ORGANIZER" },
        select: { id: true },
      }),
    )
  }

  async completeOrganizerPasswordReset(
    userId: string,
    email: string,
    isEmailVerified: boolean,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.verification.deleteMany({
        where: {
          value: userId,
          OR: [
            { identifier: { startsWith: PASSWORD_RESET_HASH_PREFIX } },
            { identifier: { startsWith: PASSWORD_RESET_RAW_PREFIX } },
          ],
        },
      })
      if (!isEmailVerified) {
        await tx.user.updateMany({
          where: { id: userId, email, accountType: "ORGANIZER", emailVerified: false },
          data: { emailVerified: true },
        })
      }
    })
  }

  /** The e-mail the account signs in with right now, or `null` for an unknown user. */
  async findEmail(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    })
    return user?.email ?? null
  }

  /**
   * Language of the e-mails to the account itself (reset password, verification, e-mail change):
   * the preferred language, else the language of the first application, else English.
   */
  async findEmailLocale(userId: string): Promise<Locale> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        locale: true,
        applications: { orderBy: { submittedAt: "asc" }, take: 1, select: { locale: true } },
      },
    })
    return user?.locale ?? user?.applications[0]?.locale ?? DEFAULT_LOCALE
  }
}
