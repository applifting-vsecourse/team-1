import { Health, Readiness } from "@/modules/monitoring/domain/health"
import { ApiProperty } from "@nestjs/swagger"

export class LivenessResponseDto {
  @ApiProperty({ enum: ["ok"] })
  status!: "ok"

  @ApiProperty({ description: "Deployed commit SHA, or 'local' outside CI builds" })
  version!: string

  @ApiProperty({ example: 3600 })
  uptimeSeconds!: number

  static fromDomain(health: Health): LivenessResponseDto {
    return { status: health.status, version: health.version, uptimeSeconds: health.uptimeSeconds }
  }
}

export class ReadinessResponseDto {
  @ApiProperty({ enum: ["ok", "error"] })
  status!: "ok" | "error"

  @ApiProperty({ enum: ["up", "down"] })
  database!: "up" | "down"

  static fromDomain(readiness: Readiness): ReadinessResponseDto {
    return { status: readiness.status, database: readiness.database }
  }
}
