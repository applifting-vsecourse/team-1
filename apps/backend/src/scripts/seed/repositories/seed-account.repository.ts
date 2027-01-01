import { PrismaService } from "@/core/prisma/prisma.service"
import { AccountType } from "@/shared/auth/domain/identity"

export type SeedUser = { id: string; name: string; email: string }

type SeedAccount = {
  user: SeedUser
  accountType: AccountType
  emailVerified: boolean
  passwordHash: string | null
}

export class SeedAccountRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string): Promise<SeedAccount | null> {
    const row = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        accountType: true,
        emailVerified: true,
        accounts: {
          where: { providerId: "credential" },
          select: { password: true },
          take: 1,
        },
      },
    })
    if (!row) return null
    const { accountType, emailVerified, accounts, ...user } = row
    return { user, accountType, emailVerified, passwordHash: accounts[0]?.password ?? null }
  }
}
