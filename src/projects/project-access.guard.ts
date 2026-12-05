import {
  CanActivate,
  ExecutionContext,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { ProjectAccessService } from './project-access.service.js';

// Checks access to :projectId before the request body is read, for routes such
// as uploads where reading it has a cost. Place after JwtAuthGuard
@Injectable()
export class ProjectAccessGuard implements CanActivate {
  constructor(private access: ProjectAccessService) {}

  async canActivate(context: ExecutionContext) {
    const { user, params } = context.switchToHttp().getRequest();

    if (!isUUID(params.projectId)) {
      throw new NotFoundException('Project not found');
    }

    await this.access.ensureAccess(user.id, params.projectId);

    return true;
  }
}
