import { PrismaService } from "@/core/prisma/prisma.service"
import { editorOf } from "@/modules/applications/domain/application-scope"
import {
  HealthAccessEntry,
  HealthAccessKind,
  HealthAccessSubject,
} from "@/modules/health-access/domain/health-access"
import { recordHealthAccess } from "@/modules/health-access/repositories/health-access-log"
import {
  HealthAccessPage,
  HealthAccessRepository,
} from "@/modules/health-access/repositories/health-access.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { Injectable } from "@nestjs/common"

export type AccessTarget = {
  organizationId: string
  applicationId: string
  termId?: string | null
}

/**
 * D-326: who looked at, printed, exported, entered or changed the health and meal restrictions of an application.
 * Writes of the data record themselves in their own transaction (`recordHealthAccess`); everything the organizer
 * only reads goes through here.
 */
@Injectable()
export class HealthAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly log: HealthAccessRepository,
    private readonly organizationAccess: OrganizationAccessService,
  ) {}

  /**
   * Records the action of `user` on every target. The caller records before it answers: when this throws, the data
   * are not shown.
   */
  async record(
    user: Identity,
    kind: HealthAccessKind,
    subject: HealthAccessSubject,
    targets: AccessTarget[],
  ): Promise<void> {
    const actor = editorOf(user)
    const entries: HealthAccessEntry[] = targets.map((target) => ({
      organizationId: target.organizationId,
      applicationId: target.applicationId,
      actor,
      kind,
      subject,
      termId: target.termId ?? null,
    }))
    await recordHealthAccess(this.prisma, entries)
  }

  async list(
    user: Identity,
    applicationId: string,
    cursor: string | undefined,
  ): Promise<HealthAccessPage> {
    const { organizationId } = await this.organizationAccess.assertCanAccessApplication(
      user,
      applicationId,
    )
    return this.log.page(organizationId, applicationId, cursor)
  }
}
