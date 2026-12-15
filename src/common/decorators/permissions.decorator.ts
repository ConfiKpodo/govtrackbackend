import { applyDecorators, SetMetadata } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiExtension,
  ApiForbiddenResponse,
} from '@nestjs/swagger';

export const PERMISSIONS_KEY = 'permissions';

// Requires the permissions, and says so in the API documentation
export const Permissions = (...permissions: string[]) =>
  applyDecorators(
    SetMetadata(PERMISSIONS_KEY, permissions),
    ApiBearerAuth(),
    ApiExtension('x-permissions', permissions),
    ApiForbiddenResponse({
      description: `Requires permission: ${permissions.join(', ')}`,
    }),
  );
