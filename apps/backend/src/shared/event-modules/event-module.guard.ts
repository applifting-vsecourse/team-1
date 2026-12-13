import { EventModule } from "@/modules/events/domain/event-modules"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { EventModulesRepository } from "@/shared/event-modules/event-modules.repository"
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from "@nestjs/common"
import { Reflector } from "@nestjs/core"
import { Request } from "express"

export const REQUIRED_MODULE_KEY = "requiredEventModule"

/**
 * The one place that refuses a request for a module the event has not switched on (D-320).
 * Reads the module from `@RequiresModule` and finds the event from the route: `:eventId`,
 * `:applicationId` or `:postId`.
 *
 * A route it cannot map to an existing event passes: the service answers it as for any foreign or
 * unknown id (403), so the guard never tells a stranger which modules an event has.
 */
@Injectable()
export class EventModuleGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly repository: EventModulesRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const module = this.reflector.getAllAndOverride<EventModule | undefined>(REQUIRED_MODULE_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (!module) return true
    const eventId = await this.findEventId(context.switchToHttp().getRequest<Request>())
    if (!eventId) return true
    if ((await this.repository.isEnabled(eventId, module)) !== false) return true
    // Only someone who belongs to the event learns that a module is off; a stranger gets the
    // service's plain 403, the same as for any foreign id.
    const user = context.switchToHttp().getRequest<{ session?: { user?: Identity } }>()
      .session?.user
    if (!user || !(await this.repository.isRelatedTo(eventId, user))) return true
    throw new AppException(HttpStatus.FORBIDDEN, "MODULE_DISABLED")
  }

  private async findEventId(request: Request): Promise<string | null> {
    const { eventId, applicationId, postId } = request.params as Record<string, string | undefined>
    if (eventId) return eventId
    if (applicationId) return this.repository.findEventIdOfApplication(applicationId)
    if (postId) return this.repository.findEventIdOfPost(postId)
    return null
  }
}
