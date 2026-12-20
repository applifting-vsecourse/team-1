import { PrismaService } from "@/core/prisma/prisma.service"
import { Injectable } from "@nestjs/common"

export type OrganizationHead = {
  organizationId: string
  name: string
  createdAt: Date
  organizerCount: number
}

@Injectable()
export class AdminOrganizationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(organizationId?: string): Promise<OrganizationHead[]> {
    const rows = await this.prisma.organization.findMany({
      where: organizationId === undefined ? undefined : { id: organizationId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        _count: { select: { members: { where: { user: { accountType: "ORGANIZER" } } } } },
      },
    })

    return rows.map(({ id, name, createdAt, _count }) => ({
      organizationId: id,
      name,
      createdAt,
      organizerCount: _count.members,
    }))
  }
}
