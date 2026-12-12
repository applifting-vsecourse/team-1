import {
  PaymentReminderPreviewResponseDto,
  PaymentReminderRowsResponseDto,
  SendPaymentRemindersRequestDto,
  SetApplicationPaymentReminderRequestDto,
  SetAutomaticPaymentReminderRequestDto,
  SetAutomaticPaymentReminderResponseDto,
} from "@/modules/payments/controllers/dto/payment-reminders.dto"
import { PaymentRemindersService } from "@/modules/payments/services/payment-reminders.service"
import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { User } from "@/shared/auth/decorators/user.decorator"
import { Identity } from "@/shared/auth/domain/identity"
import { RequiresModule } from "@/shared/event-modules/requires-module.decorator"
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

@ApiTags("payments")
@Controller("organizer")
@Auth("ORGANIZER")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class PaymentRemindersController {
  constructor(private readonly reminders: PaymentRemindersService) {}

  @RequiresModule("payments")
  @Get("events/:eventId/payment-reminders")
  @ApiOperation({ summary: "Terms of the event that wait for a payment reminder" })
  @ApiResponse({ status: 200, type: PaymentReminderRowsResponseDto })
  async waiting(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<PaymentReminderRowsResponseDto> {
    return PaymentReminderRowsResponseDto.fromDomain(await this.reminders.waiting(user, eventId))
  }

  @RequiresModule("payments")
  @Post("events/:eventId/payment-reminders")
  @HttpCode(200)
  @ApiOperation({ summary: "Send the payment reminder for the chosen terms, once" })
  @ApiResponse({ status: 200, type: PaymentReminderRowsResponseDto })
  @ApiResponse({ status: 409, description: "A term is not waiting for a reminder" })
  async send(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: SendPaymentRemindersRequestDto,
  ): Promise<PaymentReminderRowsResponseDto> {
    return PaymentReminderRowsResponseDto.fromDomain(
      await this.reminders.send(user, eventId, body.applicationTermIds),
    )
  }

  @RequiresModule("payments")
  @Get("events/:eventId/payment-reminders/automatic-preview")
  @ApiOperation({ summary: "What switching the automatic reminder on would send at once" })
  @ApiResponse({ status: 200, type: PaymentReminderPreviewResponseDto })
  async previewAutomatic(
    @User() user: Identity,
    @Param("eventId") eventId: string,
  ): Promise<PaymentReminderPreviewResponseDto> {
    return PaymentReminderPreviewResponseDto.fromDomain(
      await this.reminders.previewAutomatic(user, eventId),
    )
  }

  @RequiresModule("payments")
  @Put("events/:eventId/payment-reminders/automatic")
  @ApiOperation({ summary: "Switch the automatic payment reminder; on sends the overdue ones now" })
  @ApiResponse({ status: 200, type: SetAutomaticPaymentReminderResponseDto })
  async setAutomatic(
    @User() user: Identity,
    @Param("eventId") eventId: string,
    @Body() body: SetAutomaticPaymentReminderRequestDto,
  ): Promise<SetAutomaticPaymentReminderResponseDto> {
    return this.reminders.setAutomatic(user, eventId, body.isEnabled)
  }

  @RequiresModule("payments")
  @Put("applications/:applicationId/payments/reminder")
  @HttpCode(204)
  @ApiOperation({ summary: "Switch the payment reminder on or off for one application" })
  @ApiResponse({ status: 204 })
  async setForApplication(
    @User() user: Identity,
    @Param("applicationId") applicationId: string,
    @Body() body: SetApplicationPaymentReminderRequestDto,
  ): Promise<void> {
    await this.reminders.setApplicationDisabled(user, applicationId, !body.isEnabled)
  }
}
