import 'dotenv/config';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { COMMON_ROLES } from '../src/modules/common/common.constants';
import { PrismaService } from '../src/modules/prisma/prisma.service';

const prisma = new PrismaService();

function readAdmin(prefix: string, companyName: string) {
  const email = process.env[`${prefix}_EMAIL`]?.trim().toLowerCase();
  const password = process.env[`${prefix}_PASSWORD`];
  const name = process.env[`${prefix}_NAME`]?.trim();
  const employeeId = process.env[`${prefix}_EMPLOYEE_ID`]?.trim();

  if (!email || !password || !name || !employeeId) {
    throw new Error(`Set the four ${prefix}_* values in .env before seeding.`);
  }
  if (
    Buffer.byteLength(password, 'utf8') > 72 ||
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    throw new Error(
      `${prefix}_PASSWORD must be at least 8 characters and at most 72 UTF-8 bytes, with uppercase and lowercase letters, a number, and a special character.`,
    );
  }
  return { companyName, email, password, name, employeeId };
}

async function seedAdmins(): Promise<void> {
  const companyA = readAdmin('COMPANY_A_ADMIN', 'StockFlow Company A');
  const companyB = readAdmin('COMPANY_B_ADMIN', 'StockFlow Company B');
  if (
    companyA.email === companyB.email ||
    companyA.employeeId === companyB.employeeId
  ) {
    throw new Error(
      'The company administrators must have distinct emails and employee IDs.',
    );
  }

  const admins = await Promise.all(
    [companyA, companyB].map(async ({ password, ...admin }) => ({
      ...admin,
      passwordHash: await bcrypt.hash(password, 12),
    })),
  );

  const results = await prisma.$transaction(
    async (tx) => {
      const adminRole = await tx.roles.upsert({
        where: { titleKey: COMMON_ROLES.ADMIN },
        update: {},
        create: {
          titleKey: COMMON_ROLES.ADMIN,
          displayName: 'Admin',
          description: 'System administrator',
        },
        select: { id: true },
      });

      const messages: string[] = [];
      for (const {
        companyName,
        email,
        employeeId,
        name,
        passwordHash,
      } of admins) {
        const companies = await tx.tenants.findMany({
          where: { name: companyName, isActive: true },
          select: { id: true },
          take: 2,
        });
        if (companies.length !== 1) {
          throw new Error(
            `Expected exactly one active company named "${companyName}".`,
          );
        }
        const tenantId = companies[0].id;

        const matches = await tx.users.findMany({
          where: { OR: [{ email }, { employeeId }] },
          select: {
            id: true,
            email: true,
            employeeId: true,
            isActive: true,
            userRoles: {
              where: { roleId: adminRole.id, isActive: 1 },
              select: { id: true },
            },
            userTenants: {
              where: { OR: [{ tenantId }, { isActive: true }] },
              select: { tenantId: true, isActive: true },
            },
          },
          take: 2,
        });
        if (matches.length === 0) {
          await tx.users.create({
            data: {
              name,
              email,
              employeeId,
              passwordHash,
              isActive: true,
              mustChangePassword: false,
              passwordChangedAt: new Date(),
              userRoles: { create: { roleId: adminRole.id, isActive: 1 } },
              userTenants: { create: { tenantId, isActive: true } },
            },
            select: { id: true },
          });
          messages.push(`${companyName}: administrator created.`);
          continue;
        }

        const existing = matches[0];
        if (
          matches.length !== 1 ||
          existing.email !== email ||
          existing.employeeId !== employeeId ||
          !existing.isActive ||
          existing.userRoles.length !== 1
        ) {
          throw new Error(
            `${companyName}: the email and employee ID must identify the same active administrator.`,
          );
        }
        if (
          existing.userTenants.some(
            (membership) =>
              membership.tenantId !== tenantId || !membership.isActive,
          )
        ) {
          throw new Error(
            `${companyName}: the existing administrator has a conflicting company membership.`,
          );
        }
        if (existing.userTenants.length === 0) {
          await tx.userTenants.create({
            data: { userId: existing.id, tenantId, isActive: true },
          });
          messages.push(`${companyName}: existing administrator assigned.`);
        } else {
          messages.push(`${companyName}: administrator already assigned.`);
        }
      }
      return messages;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );

  for (const message of results) console.log(message);
}

seedAdmins()
  .catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : 'Admin seed failed.',
    );
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
