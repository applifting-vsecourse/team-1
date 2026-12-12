import { AdminFeesQueryDto } from "@/modules/events/controllers/dto/admin-fees.query.dto"
import { AdminFeesResponseDto } from "@/modules/events/controllers/dto/event-fee.response.dto"
import { EventFeesService } from "@/modules/events/services/event-fees.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { Controller, Get, Query, UsePipes, ValidationPipe } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("admin")
@Controller("admin/fees")
@Auth("ADMIN")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class AdminFeesController {
  constructor(private readonly fees: EventFeesService) {}

  @Get()
  @ApiOperation({
    summary:
      "Fees of all organizations for events whose first term starts in the period, grouped by organization",
  })
  @ApiResponse({ status: 200, type: AdminFeesResponseDto })
  @ApiResponse({
    status: 400,
    description: "VALIDATION_FAILED — malformed dates or from after to.",
  })
  @ApiResponse({ status: 403, description: "Not an admin account." })
  async list(@Query() query: AdminFeesQueryDto): Promise<AdminFeesResponseDto> {
    return AdminFeesResponseDto.fromDomain(await this.fees.forPeriod(query.from, query.to))
  }
}
