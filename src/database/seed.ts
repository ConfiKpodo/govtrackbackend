import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { PERMISSIONS, REGIONS } from './seed-data.js';

// Safe to run repeatedly: it only adds missing rows and never changes or
// deletes existing ones.
async function seed() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }

  const roleName = process.env.ADMIN_ROLE || 'Administrator';
  const adminEmail = process.env.ADMIN_EMAIL;
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    await prisma.$transaction(
      async (tx) => {
        const permissions = await tx.permissions.createMany({
          data: PERMISSIONS.map((name) => ({ name })),
          skipDuplicates: true,
        });

        const role = await tx.roles.upsert({
          where: { name: roleName },
          update: {},
          create: { name: roleName },
        });

        const seeded = await tx.permissions.findMany({
          where: { name: { in: PERMISSIONS } },
          select: { id: true },
        });

        const assignments = await tx.role_permissions.createMany({
          data: seeded.map(({ id }) => ({
            role_id: role.id,
            permission_id: id,
          })),
          skipDuplicates: true,
        });

        const regions = await tx.regions.createMany({
          data: REGIONS,
          skipDuplicates: true,
        });

        console.log(`Permissions added: ${permissions.count}`);
        console.log(`Assigned to "${roleName}": ${assignments.count}`);
        console.log(`Regions added: ${regions.count}`);

        if (!adminEmail) {
          console.log('ADMIN_EMAIL not set, so no user was given the role');
          return;
        }

        const user = await tx.users.findUnique({
          where: { email: adminEmail },
          select: { id: true },
        });

        if (!user) {
          throw new Error(
            'No user has the ADMIN_EMAIL address. Register it first. Nothing was changed.',
          );
        }

        await tx.user_roles.createMany({
          data: [{ user_id: user.id, role_id: role.id }],
          skipDuplicates: true,
        });

        console.log(`The ADMIN_EMAIL user has the "${roleName}" role`);
      },
      { timeout: 30_000 },
    );
  } finally {
    await prisma.$disconnect();
  }
}

await seed();
