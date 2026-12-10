import { Auth } from "@/shared/auth/decorators/auth.decorator"
import { Controller, Post } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"

/** Lets the admin check that errors reach Sentry (#1141, docs/MONITORING.md). */
@ApiTags("monitoring")
@Controller("monitoring")
@Auth("ADMIN")
export class TestErrorController {
  @Post("test-error")
  @ApiOperation({ summary: "Throws an error on purpose, so it shows up in Sentry" })
  @ApiResponse({ status: 500, description: "INTERNAL — the test error" })
  testError(): never {
    throw new Error(`Sentry test error ${new Date().toISOString()}`)
  }
}
