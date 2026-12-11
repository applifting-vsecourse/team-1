import { PrismaService } from "@/core/prisma/prisma.service"
import { Injectable } from "@nestjs/common"

@Injectable()
export class DatabaseStatusRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Runs the cheapest possible query; resolves false instead of throwing when it fails. */
  async isReachable(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`
      return true
    } catch {
      return false
    }
  }
}
