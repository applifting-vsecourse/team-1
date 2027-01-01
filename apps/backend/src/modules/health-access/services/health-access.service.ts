import { Transaction } from "@/core/prisma/unit-of-work"
import { editorOf } from "@/modules/applications/domain/application-scope"
import {
  HealthAccessEntry,
  HealthAccessKind,
  HealthAccessSubject,
} from "@/modules/health-access/domain/health-access"
import {
  HealthAccessPage,
  HealthAccessRepository,
} from "@/modules/health-access/repositories/health-access.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

export type AccessTarget = {
  organizationId: string
  applicationId: string
  termId?: string | null
}

/**
 * D-326: who looked at, printed, exported, entered or changed the health and meal restrictions of an application.
 * Callers writing data pass their transaction so the data and the audit record commit together.
 */
@Injectable()
export class HealthAccessService {
  constructor(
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
    tx?: Transaction,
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
    await this.log.record(entries, tx)
  }

  async list(
    user: Identity,
    applicationId: string,
    page: number,
    upTo?: string,
  ): Promise<HealthAccessPage> {
    const { organizationId } = await this.organizationAccess.assertCanAccessApplication(
      user,
      applicationId,
    )
    const log = await this.log.page(organizationId, applicationId, page, upTo)
    if (!log) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    return log
  }
}
