import { EventModule } from "@/modules/events/domain/event-modules"
import { EventModuleGuard, REQUIRED_MODULE_KEY } from "@/shared/event-modules/event-module.guard"
import { applyDecorators, SetMetadata, UseGuards } from "@nestjs/common"
import { ApiResponse } from "@nestjs/swagger"

/**
 * Marks a controller or handler as part of a paid module: with the module switched off for the
 * event the request is refused with 403 `MODULE_DISABLED`.
 *
 * Guards run in the order the decorators are applied, bottom up, so write it above `@Auth(...)`:
 * a visitor without a session still gets 401, not a statement about the event's modules.
 *
 * @example
 * @Controller('organizer/events/:eventId/transport')
 * @RequiresModule('documentsLogistics')
 * @Auth('ORGANIZER')
 */
export const RequiresModule = (module: EventModule): MethodDecorator & ClassDecorator =>
  applyDecorators(
    SetMetadata(REQUIRED_MODULE_KEY, module),
    UseGuards(EventModuleGuard),
    ApiResponse({ status: 403, description: "MODULE_DISABLED: the event has this module off." }),
  )
