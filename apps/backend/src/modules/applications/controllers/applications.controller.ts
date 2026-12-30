import { Locale } from "@/core/email/locale"
import { SubmitApplicationRequestDto } from "@/modules/applications/controllers/dto/submit-application.request.dto"
import { SubmitApplicationResponseDto } from "@/modules/applications/controllers/dto/submit-application.response.dto"
import { ApplicationsService } from "@/modules/applications/services/applications.service"
import { RequestLocale } from "@/shared/i18n/request-locale"
import { RateLimitGuard } from "@/shared/rate-limit/rate-limit.guard"
import { Body, Controller, Param, Post, UseGuards, UsePipes, ValidationPipe } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

/** Public — no `@Auth`: applicants submit without an account. */
@ApiTags("applications")
@Controller("public/events")
@UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post(":publicToken/applications")
  @UseGuards(RateLimitGuard)
  @ApiOperation({
    summary: "Submit an application; every selected term is confirmed or waitlisted at once",
  })
  @ApiResponse({ status: 201, type: SubmitApplicationResponseDto })
  @ApiResponse({
    status: 400,
    description:
      "VALIDATION_FAILED — invalid data, a term that is not (or no longer) in the event, or an e-mail that can't apply (deliberately not told apart).",
  })
  @ApiResponse({ status: 404, description: "Unknown or not yet open link (NOT_FOUND)." })
  @ApiResponse({ status: 409, description: "Registration is paused (REGISTRATION_PAUSED)." })
  @ApiResponse({
    status: 429,
    description:
      "TOO_MANY_REQUESTS — over 100 submissions a minute or 500 an hour from one IP address, or over 10 an hour with one applicant e-mail.",
  })
  async submit(
    @Param("publicToken") publicToken: string,
    @Body() body: SubmitApplicationRequestDto,
    @RequestLocale() locale: Locale,
  ): Promise<SubmitApplicationResponseDto> {
    const saved = await this.applications.submit(publicToken, body, locale)
    return SubmitApplicationResponseDto.fromDomain(saved)
  }
}
