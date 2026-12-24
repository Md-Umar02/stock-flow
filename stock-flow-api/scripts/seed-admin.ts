import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../src/modules/prisma/prisma.service';

const prisma = new PrismaService();

async function seedAdmin(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim();
  const employeeId = process.env.ADMIN_EMPLOYEE_ID?.trim();

  if (!email || !password || !name || !employeeId) {
    throw new Error('Set ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, and ADMIN_EMPLOYEE_ID in .env before running this script.');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('ADMIN_PASSWORD must be at most 72 UTF-8 bytes for bcrypt.');
  }
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new Error('ADMIN_PASSWORD must have at least 8 characters, uppercase and lowercase letters, a number, and a special character.');
  }

  const existing = await prisma.users.findFirst({
    where: { OR: [{ email }, { employeeId }] },
    select: { id: true, email: true, employeeId: true },
  });
  if (existing) {
    throw new Error(`A user already exists with the supplied email or employee ID (user ID ${existing.id}). No account was changed.`);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async (tx) => {
    const adminRole = await tx.roles.upsert({
      where: { titleKey: 'admin' },
      update: {},
      create: { titleKey: 'admin', displayName: 'Admin', description: 'System administrator' },
      select: { id: true },
    });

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
      },
      select: { id: true },
    });
  });

  console.log(`Admin account created for ${email}. The password was not printed.`);
}

seedAdmin()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Admin seed failed.');
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
