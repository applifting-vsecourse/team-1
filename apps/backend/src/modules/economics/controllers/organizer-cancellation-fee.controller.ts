import { CancellationFeeRequestDto } from "@/modules/economics/controllers/dto/cancellation-fee.dto"
import { CancellationFeeService } from "@/modules/economics/services/cancellation-fee.service"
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
  Put,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("economics")
@Controller("organizer/applications/:applicationId/terms/:termId/cancellation-fee")
@RequiresModule("economics")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
@ApiResponse({ status: 401, description: "Not signed in." })
@ApiResponse({ status: 403, description: "Unknown or foreign application." })
export class OrganizerCancellationFeeController {
  constructor(private readonly fees: CancellationFeeService) {}

  @Put()
  @HttpCode(204)
  @ApiOperation({
    summary:
      "Write the amount kept of a cancelled term, or change it; at most up to its overpayment",
  })
  @ApiResponse({ status: 204 })
  @ApiResponse({
    status: 409,
    description: "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT (params.maximum)",
  })
  async write(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("termId") termId: string,
    @Body() body: CancellationFeeRequestDto,
  ): Promise<void> {
    await this.fees.write(user, applicationId, termId, body.amountCzk, body.date)
  }

  @Delete()
  @HttpCode(204)
  @ApiOperation({ summary: "Delete the amount kept of a cancelled term" })
  @ApiResponse({ status: 204 })
  @ApiResponse({ status: 404, description: "CANCELLATION_FEE_NOT_FOUND" })
  async delete(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Param("termId") termId: string,
  ): Promise<void> {
    await this.fees.delete(user, applicationId, termId)
  }
}
