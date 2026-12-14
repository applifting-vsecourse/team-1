import {
  IncomeItemIdResponseDto,
  IncomeItemRequestDto,
} from "@/modules/economics/controllers/dto/income-item.dto"
import { IncomeAccessGuard } from "@/modules/economics/controllers/income-access.guard"
import { IncomeItemsService } from "@/modules/economics/services/income-items.service"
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
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

const INVALID_INCOME =
  "INCOME_ITEM_NAME_REQUIRED, INCOME_ITEM_AMOUNT_INVALID, INCOME_ITEM_AMOUNT_TOO_HIGH, INCOME_ITEM_DATE_INVALID or VALIDATION_FAILED"

@ApiTags("economics")
@Controller("organizer/events/:eventId/incomes")
// Above `@Auth`: guards run bottom-up, so a missing session is still a 401.
@UseGuards(IncomeAccessGuard)
@RequiresModule("economics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign event or income." })
export class OrganizerIncomesController {
  constructor(private readonly incomes: IncomeItemsService) {}

  @Post()
  @ApiOperation({ summary: "Record an income of the event, apart from the payments" })
  @ApiResponse({ status: 201, type: IncomeItemIdResponseDto })
  @ApiResponse({ status: 400, description: INVALID_INCOME })
  create(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: IncomeItemRequestDto,
  ): Promise<IncomeItemIdResponseDto> {
    return this.incomes.create(user, eventId, body)
  }

  @Put(":incomeId")
  @ApiOperation({ summary: "Change a recorded income" })
  @ApiResponse({ status: 200, type: IncomeItemIdResponseDto })
  @ApiResponse({ status: 400, description: INVALID_INCOME })
  @ApiResponse({
    status: 409,
    description: "INCOME_ITEM_CANCELLATION_FEE: only its application changes it",
  })
  update(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("incomeId") incomeId: string,
    @Body() body: IncomeItemRequestDto,
  ): Promise<IncomeItemIdResponseDto> {
    return this.incomes.update(user, eventId, incomeId, body)
  }

  @Delete(":incomeId")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete a recorded income for good" })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description: "INCOME_ITEM_CANCELLATION_FEE: only its application changes it",
  })
  delete(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Param("incomeId") incomeId: string,
  ): Promise<void> {
    return this.incomes.delete(user, eventId, incomeId)
  }
}
