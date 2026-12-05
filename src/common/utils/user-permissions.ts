import type { PrismaService } from '../../prisma/prisma.service.js';

// For rules a route guard cannot express, such as "the author, or anyone
// holding this permission"
export async function userHasPermission(
  prisma: PrismaService,
  userId: string,
  name: string,
) {
  const count = await prisma.permissions.count({
    where: {
      name,
      role_permissions: {
        some: { roles: { user_roles: { some: { user_id: userId } } } },
      },
    },
  });

  return count > 0;
}
