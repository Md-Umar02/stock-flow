import { PrismaClient, ProductApprovalAction } from '@prisma/client';
import { ApiLogger } from '../../logger/logger.service';
import { StorageService } from '../storage/storage.service';
import { PRODUCT_MESSAGES } from './product.constants';
import { ProductService } from './product.service';

/*
 * This suite writes to existing fixtures and is disabled unless its dedicated
 * disposable database URL and explicit write approval are supplied. The
 * concurrent fixture must be pending with no inventory. The rollback fixture
 * must be pending with one existing inventory row and otherwise valid active
 * approval dependencies. Approval consumes the concurrent fixture.
 */

interface ProductApprovalIntegrationConfig {
  databaseUrl: string;
  tenantId: number;
  managerId: number;
  concurrentProductId: number;
  rollbackProductId: number;
}

function positiveIntegerEnvironmentValue(key: string): number | null {
  const value = process.env[key];
  if (!value || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function readIntegrationConfig(): ProductApprovalIntegrationConfig | null {
  const databaseUrl = process.env.PRODUCT_APPROVAL_TEST_DATABASE_URL?.trim();
  const writesApproved =
    process.env.PRODUCT_APPROVAL_TEST_ALLOW_WRITES === 'YES';
  const tenantId = positiveIntegerEnvironmentValue(
    'PRODUCT_APPROVAL_TEST_TENANT_ID',
  );
  const managerId = positiveIntegerEnvironmentValue(
    'PRODUCT_APPROVAL_TEST_MANAGER_ID',
  );
  const concurrentProductId = positiveIntegerEnvironmentValue(
    'PRODUCT_APPROVAL_TEST_CONCURRENT_PRODUCT_ID',
  );
  const rollbackProductId = positiveIntegerEnvironmentValue(
    'PRODUCT_APPROVAL_TEST_ROLLBACK_PRODUCT_ID',
  );

  if (
    !databaseUrl ||
    !writesApproved ||
    tenantId === null ||
    managerId === null ||
    concurrentProductId === null ||
    rollbackProductId === null
  ) {
    return null;
  }
  return {
    databaseUrl,
    tenantId,
    managerId,
    concurrentProductId,
    rollbackProductId,
  };
}

const integrationConfig = readIntegrationConfig();
const integrationTest = integrationConfig ? it : it.skip;

describe('Product approval database integration', () => {
  const config = integrationConfig;
  const prisma = config
    ? new PrismaClient({ datasourceUrl: config.databaseUrl })
    : null;
  const logger = { error: jest.fn() } as unknown as ApiLogger;
  const service = prisma
    ? new ProductService(prisma, {} as StorageService, logger)
    : null;

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
  });

  integrationTest(
    'allows only one concurrent approval to initialize inventory',
    async () => {
      if (!config || !prisma || !service) return;
      const product = await prisma.products.findFirst({
        where: { id: config.concurrentProductId, tenantId: config.tenantId },
        select: { statusId: true },
      });
      const pendingStatus = await prisma.productApprovalStatus.findUnique({
        where: { titleKey: 'PENDING' },
        select: { id: true },
      });
      if (!product || !pendingStatus || product.statusId !== pendingStatus.id) {
        throw new Error(
          'Concurrent approval fixture must be a pending product',
        );
      }

      const results = await Promise.all([
        service.approve(
          config.tenantId,
          config.concurrentProductId,
          config.managerId,
        ),
        service.approve(
          config.tenantId,
          config.concurrentProductId,
          config.managerId,
        ),
      ]);

      expect(results.filter(({ status }) => status)).toHaveLength(1);
      expect(results.filter(({ status }) => !status)).toHaveLength(1);
      expect(
        await prisma.inventory.count({
          where: {
            tenantId: config.tenantId,
            productId: config.concurrentProductId,
          },
        }),
      ).toBe(1);
      expect(
        await prisma.productApprovalHistory.count({
          where: {
            tenantId: config.tenantId,
            productId: config.concurrentProductId,
            actionType: ProductApprovalAction.APPROVED,
          },
        }),
      ).toBe(1);
    },
  );

  integrationTest(
    'rolls back the status update when the inventory uniqueness constraint fails',
    async () => {
      if (!config || !prisma || !service) return;
      const product = await prisma.products.findFirst({
        where: { id: config.rollbackProductId, tenantId: config.tenantId },
        select: { statusId: true },
      });
      const pendingStatus = await prisma.productApprovalStatus.findUnique({
        where: { titleKey: 'PENDING' },
        select: { id: true },
      });
      const existingInventory = await prisma.inventory.findFirst({
        where: {
          tenantId: config.tenantId,
          productId: config.rollbackProductId,
        },
        select: { id: true },
      });
      if (
        !product ||
        !pendingStatus ||
        product.statusId !== pendingStatus.id ||
        !existingInventory
      ) {
        throw new Error(
          'Rollback fixture must be pending and already have an inventory row',
        );
      }

      const result = await service.approve(
        config.tenantId,
        config.rollbackProductId,
        config.managerId,
      );

      expect(result).toMatchObject({
        status: false,
        message: PRODUCT_MESSAGES.INVENTORY_ALREADY_INITIALIZED,
      });
      const unchangedProduct = await prisma.products.findFirst({
        where: { id: config.rollbackProductId, tenantId: config.tenantId },
        select: { statusId: true },
      });
      expect(unchangedProduct?.statusId).toBe(pendingStatus.id);
      expect(
        await prisma.productApprovalHistory.count({
          where: {
            tenantId: config.tenantId,
            productId: config.rollbackProductId,
            actionType: ProductApprovalAction.APPROVED,
          },
        }),
      ).toBe(0);
    },
  );
});
