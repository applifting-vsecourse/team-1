import {
  Catalog,
  CatalogEventDetail,
  organizationsOf,
  toCatalogEvent,
} from "@/modules/applications/domain/public-catalog"
import { PublicCatalogRepository } from "@/modules/applications/repositories/public-catalog.repository"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

@Injectable()
export class PublicCatalogService {
  constructor(
    private readonly repository: PublicCatalogRepository,
    private readonly registration: RegistrationLaunchService,
  ) {}

  async list(): Promise<Catalog> {
    await this.registration.launchDue({ publishedInCatalog: true })
    const published = await this.repository.listPublished()
    const events = published.map(toCatalogEvent)
    return { organizations: organizationsOf(events), events }
  }

  /**
   * An unknown event and one without a working application link are the same 404 with nothing to
   * tell them apart, whatever the reason: the system must not reveal that an event is being
   * prepared (PO, #738; D-116).
   */
  async getEvent(publicToken: string): Promise<CatalogEventDetail> {
    await this.registration.launchDue({ publicToken })
    const event = await this.repository.findAccessible(publicToken)
    if (!event) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return event
  }

  async getPhoto(
    publicToken: string,
  ): Promise<{ contentType: string; data: Uint8Array; updatedAt: Date }> {
    await this.registration.launchDue({ publicToken })
    const photo = await this.repository.findAccessiblePhoto(publicToken)
    if (!photo) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return photo
  }
}
