import type { PrismaService } from '../prisma/prisma.service';
import { TenantsService } from './tenants.service';

describe('TenantsService', () => {
  const findMany = jest.fn();
  const findFirst = jest.fn();
  const service = new TenantsService({
    userTenants: { findMany, findFirst },
  } as unknown as PrismaService);

  it('lists only the current user’s active memberships in active companies', async () => {
    const tenant = { id: 23, name: 'Assigned company', themeKey: 'company-b' };
    findMany.mockResolvedValue([{ tenant }]);
    await expect(service.getAssignedTenants(7)).resolves.toEqual([tenant]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 7, isActive: true, tenant: { isActive: true } },
        select: {
          tenant: { select: { id: true, name: true, themeKey: true } },
        },
      }),
    );
  });

  it('requires the specific active tenant and membership for the current user', async () => {
    findFirst.mockResolvedValue(null);
    await expect(service.hasActiveMembership(7, 23)).resolves.toBe(false);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        userId: 7,
        tenantId: 23,
        isActive: true,
        tenant: { isActive: true },
      },
      select: { id: true },
    });
  });
});
