import {
  EventFeePreviewResponseDto,
  EventFeeResponseDto,
} from "@/modules/events/controllers/dto/event-fee.response.dto"
import { EventModulesDto } from "@/modules/events/controllers/dto/event-modules.dto"
import { EventFeesService } from "@/modules/events/services/event-fees.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { Body, Controller, Get, HttpCode, Param, Post } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("events")
@Controller("organizer/events/:eventId/fee")
@Auth("ORGANIZER")
export class EventFeeController {
  constructor(private readonly fees: EventFeesService) {}

  @Get()
  @ApiOperation({ summary: "Fee for the participants of the event (D-321, D-322, D-323)" })
  @ApiResponse({ status: 200, type: EventFeeResponseDto })
  @ApiResponse({ status: 403, description: "The event belongs to another organization." })
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<EventFeeResponseDto> {
    return EventFeeResponseDto.fromDomain(await this.fees.forEvent(user, eventId))
  }

  @Post("preview")
  @HttpCode(200)
  @ApiOperation({ summary: "Preview the fee for proposed event modules without saving them." })
  @ApiResponse({ status: 200, type: EventFeePreviewResponseDto })
  @ApiResponse({ status: 400, description: "Missing or unknown module." })
  @ApiResponse({ status: 403, description: "The event belongs to another organization." })
  async preview(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() modules: EventModulesDto,
  ): Promise<EventFeePreviewResponseDto> {
    return this.fees.forEventPreview(user, eventId, modules)
  }
}
