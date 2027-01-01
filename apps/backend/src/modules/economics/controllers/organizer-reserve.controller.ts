import { CostClosingResponseDto } from "@/modules/economics/controllers/dto/cost-item.dto"
import {
  ReserveIdResponseDto,
  ReserveRequestDto,
} from "@/modules/economics/controllers/dto/reserve.dto"
import { ReserveService } from "@/modules/economics/services/reserve.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiQuery, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("economics")
@Controller("organizer/events/:eventId/economics/reserve")
@RequiresModule("economics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({
  status: 403,
  description: "Unknown or foreign event or reserve.",
})
export class OrganizerReserveController {
  constructor(private readonly reserve: ReserveService) {}

  @Put()
  @ApiOperation({ summary: "Add the budget reserve of the event or change its amount (D-388)" })
  @ApiResponse({ status: 200, type: ReserveIdResponseDto })
  @ApiResponse({
    status: 400,
    description: "COST_RESERVE_AMOUNT_INVALID, COST_RESERVE_AMOUNT_TOO_HIGH or VALIDATION_FAILED",
  })
  @ApiResponse({ status: 409, description: "COST_RESERVE_CHANGED or COST_RESERVE_CLOSED" })
  save(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: ReserveRequestDto,
  ): Promise<ReserveIdResponseDto> {
    return this.reserve.save(user, eventId, body)
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ summary: "Delete the budget reserve when nothing has been drawn (D-396)" })
  @ApiQuery({
    name: "originalAmount",
    type: Number,
    description: "Whole CZK when the confirmation opened.",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  @ApiResponse({ status: 409, description: "COST_RESERVE_HAS_EXPENSES or COST_RESERVE_CHANGED" })
  delete(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Query("reserveId") reserveId: string,
    @Query("originalAmount") originalAmount: string,
  ): Promise<void> {
    // Number alone would treat an empty query parameter as confirmation of a zero reserve.
    const amount = /^(0|[1-9]\d*)$/.test(originalAmount) ? Number(originalAmount) : undefined
    return this.reserve.delete(user, eventId, reserveId, amount)
  }

  @Post("close")
  @HttpCode(200)
  @ApiOperation({ summary: "Close the reserve: it counts only what was drawn (D-212)" })
  @ApiResponse({ status: 200, type: CostClosingResponseDto })
  close(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Query("reserveId") reserveId: string,
  ): Promise<CostClosingResponseDto> {
    return this.reserve.setClosed(user, eventId, reserveId, true)
  }

  @Post("reopen")
  @HttpCode(200)
  @ApiResponse({ status: 400, description: "VALIDATION_FAILED" })
  @ApiOperation({ summary: "Reopen a closed reserve" })
  @ApiResponse({ status: 200, type: CostClosingResponseDto })
  reopen(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Query("reserveId") reserveId: string,
  ): Promise<CostClosingResponseDto> {
    return this.reserve.setClosed(user, eventId, reserveId, false)
  }
}
