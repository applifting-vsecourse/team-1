import {
  HealthAccessEntryDto,
  HealthAccessPageDto,
} from "@/modules/health-access/controllers/dto/health-access.dto"
import { HealthAccessService } from "@/modules/health-access/services/health-access.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import { Controller, Get, HttpStatus, Param, ParseIntPipe, Query } from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("health-access")
@Controller("organizer/applications/:applicationId/health-access-log")
@RequiresModule("documentsLogistics")
@Auth("ORGANIZER")
export class OrganizerHealthAccessController {
  constructor(private readonly access: HealthAccessService) {}

  @Get()
  @ApiOperation({
    summary: "Who viewed, printed, exported, entered or changed the health and meal restrictions",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "Starts at 1." })
  @ApiQuery({
    name: "upTo",
    required: false,
    type: String,
    description: "Id of the newest record of the first page; later records are left out.",
  })
  @ApiResponse({ status: 200, type: HealthAccessPageDto })
  @ApiResponse({ status: 403, description: "Application of another organization" })
  async list(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Query("page", new ParseIntPipe({ optional: true })) page?: number,
    @Query("upTo") upTo?: string,
  ): Promise<HealthAccessPageDto> {
    // Express parses a repeated parameter into an array, whatever the type above says.
    if (upTo !== undefined && typeof upTo !== "string") {
      throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
    }
    // The upper bound keeps an absurd number from overflowing the database offset.
    const log = await this.access.list(
      user,
      applicationId,
      Math.min(Math.max(page ?? 1, 1), 100_000),
      upTo,
    )
    return {
      total: log.total,
      items: log.items.map((row) => HealthAccessEntryDto.fromDomain(row)),
    }
  }
}
