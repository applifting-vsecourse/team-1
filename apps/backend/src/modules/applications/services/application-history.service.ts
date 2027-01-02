import { buildApplicationHistory } from "@/modules/applications/domain/application-history"
import { HistoryPage, pageOfHistory } from "@/modules/applications/domain/application-history-page"
import { ApplicationHistoryRepository } from "@/modules/applications/repositories/application-history.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class ApplicationHistoryService {
  constructor(
    private readonly repository: ApplicationHistoryRepository,
    private readonly access: OrganizationAccessService,
  ) {}

  async get(
    user: Identity,
    applicationId: string,
    page: number,
    upTo?: string,
  ): Promise<HistoryPage> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const source = await this.repository.find(applicationId, organizationId)
    if (!source) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    const history = pageOfHistory(buildApplicationHistory(source), page, upTo)
    if (!history) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    return history
  }
}
