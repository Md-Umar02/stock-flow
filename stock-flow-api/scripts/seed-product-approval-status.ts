import 'dotenv/config';
import { PrismaService } from '../src/modules/prisma/prisma.service';

const PRODUCT_APPROVAL_STATUSES = [
  { titleKey: 'PENDING', displayName: 'Pending' },
  { titleKey: 'APPROVED', displayName: 'Approved' },
  { titleKey: 'REJECTED', displayName: 'Rejected' },
] as const;

async function seedProductApprovalStatuses(): Promise<void> {
  const prisma = new PrismaService();

  try {
    for (const status of PRODUCT_APPROVAL_STATUSES) {
      await prisma.productApprovalStatus.upsert({
        where: { titleKey: status.titleKey },
        update: { displayName: status.displayName },
        create: status,
      });
    }
    console.log('Product approval statuses are present.');
  } finally {
    await prisma.$disconnect();
  }
}

void seedProductApprovalStatuses().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : 'Product approval status seed failed.',
  );
  process.exitCode = 1;
});
