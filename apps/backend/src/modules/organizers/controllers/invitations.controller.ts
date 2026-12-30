import { Locale } from "@/core/email/locale"
import {
  AcceptInvitationDto,
  InvitationTokenDto,
} from "@/modules/organizers/controllers/dto/organizers.request.dto"
import { InvitationDetailDto } from "@/modules/organizers/controllers/dto/organizers.response.dto"
import { InvitationsService } from "@/modules/organizers/services/invitations.service"
import { RequestLocale } from "@/shared/i18n/request-locale"
import { RateLimitGuard } from "@/shared/rate-limit/rate-limit.guard"
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

/** Public — no `@Auth`. The token travels in the body, so it never lands in a URL or a log. */
@ApiTags("organizers")
@Controller("public/invitations")
@UseGuards(RateLimitGuard)
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post("lookup")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Who invites where, for the holder of an invitation link" })
  @ApiResponse({ status: 200, type: InvitationDetailDto })
  @ApiResponse({ status: 410, description: "INVITATION_INVALID" })
  async lookup(@Body() body: InvitationTokenDto): Promise<InvitationDetailDto> {
    const { email, organizationName, inviterName } = await this.invitations.find(body.token)
    return { email, organizationName, inviterName }
  }

  @Post("accept")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Create the invited organizer's account and membership" })
  @ApiResponse({ status: 410, description: "INVITATION_INVALID" })
  async accept(@Body() body: AcceptInvitationDto, @RequestLocale() locale: Locale): Promise<void> {
    await this.invitations.accept(body, locale)
  }
}
