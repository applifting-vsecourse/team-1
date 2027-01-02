import { Config } from "@/shared/config/config.service"
import { AppException } from "@/shared/errors/app.exception"
import { Controller, HttpCode, HttpStatus, Post, Req } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import type { Request } from "express"
import { Webhook } from "standardwebhooks"
import { permanentBounce } from "./domain/permanent-bounce"
import { EmailFailureService } from "./email-failure.service"

@ApiTags("email")
@Controller("webhooks/resend")
export class ResendWebhookController {
  constructor(
    private readonly config: Config,
    private readonly failures: EmailFailureService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Receive a signed Resend delivery event" })
  @ApiResponse({ status: 401, description: "Missing or invalid webhook signature" })
  @ApiResponse({ status: 503, description: "Retry after the sending worker commits" })
  async receive(@Req() request: Request): Promise<void> {
    const bounce = permanentBounce(this.verify(request), new Date())
    if (bounce) await this.failures.recordBounce(bounce)
  }

  private verify(request: Request): unknown {
    const secret = this.config.resendWebhookSecret?.trim()
    const id = request.get("svix-id")
    const timestamp = request.get("svix-timestamp")
    const signature = request.get("svix-signature")
    if (!secret || !id || !timestamp || !signature || !Buffer.isBuffer(request.body)) {
      throw new AppException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED")
    }
    try {
      return new Webhook(secret).verify(request.body, {
        "webhook-id": id,
        "webhook-timestamp": timestamp,
        "webhook-signature": signature,
      })
    } catch {
      throw new AppException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED")
    }
  }
}
