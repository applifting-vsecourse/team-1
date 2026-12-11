import { MonitoringService } from "@/modules/monitoring/services/monitoring.service"
import { Controller, Get, Header, HttpStatus, Res } from "@nestjs/common"
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger"
import { Response } from "express"
import { LivenessResponseDto, ReadinessResponseDto } from "./dto/liveness.response.dto"

/**
 * Public status endpoints for the uptime monitor (Better Stack, docs/MONITORING.md) and the
 * container healthcheck. They have no rate limit: RateLimitGuard applies only where a route
 * opts in.
 */
@ApiTags("monitoring")
@Controller("health")
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOperation({ summary: "Liveness: the process runs; deployed version and uptime" })
  @ApiResponse({ status: 200, type: LivenessResponseDto })
  health(): LivenessResponseDto {
    return LivenessResponseDto.fromDomain(this.monitoring.health())
  }

  @Get("ready")
  @Header("Cache-Control", "no-store")
  @ApiOperation({ summary: "Readiness: the process runs and the database answers" })
  @ApiResponse({ status: 200, type: ReadinessResponseDto })
  @ApiResponse({ status: 503, type: ReadinessResponseDto, description: "The database is down" })
  async ready(@Res({ passthrough: true }) response: Response): Promise<ReadinessResponseDto> {
    const readiness = await this.monitoring.readiness()
    if (readiness.status !== "ok") response.status(HttpStatus.SERVICE_UNAVAILABLE)
    return ReadinessResponseDto.fromDomain(readiness)
  }
}
