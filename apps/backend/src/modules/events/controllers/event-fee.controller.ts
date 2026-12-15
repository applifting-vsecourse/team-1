import { OrganizerEventFeeResponseDto } from "@/modules/events/controllers/dto/event-fee.response.dto"
import { EventFeesService } from "@/modules/events/services/event-fees.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { Controller, Get, Param } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("events")
@Controller("organizer/events/:eventId/fee")
@Auth("ORGANIZER")
export class EventFeeController {
  constructor(private readonly fees: EventFeesService) {}

  @Get()
  @ApiOperation({ summary: "Fee for the participants of the event (D-321, D-322, D-323)" })
  @ApiResponse({ status: 200, type: OrganizerEventFeeResponseDto })
  @ApiResponse({ status: 403, description: "The event belongs to another organization." })
  async get(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<OrganizerEventFeeResponseDto> {
    return OrganizerEventFeeResponseDto.fromDomain(await this.fees.forEvent(user, eventId))
  }
}
