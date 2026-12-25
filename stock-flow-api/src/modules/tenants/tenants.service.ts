import { Injectable } from '@nestjs/common';
import { COMMON_ROLES } from '../common/common.constants';
import { PrismaService } from '../prisma/prisma.service';

export function canSwitchCompanies(roleKeys: readonly string[]): boolean {
  return (
    roleKeys.includes(COMMON_ROLES.MANAGER) &&
    !roleKeys.includes(COMMON_ROLES.ADMIN) &&
    !roleKeys.includes(COMMON_ROLES.STAFF)
  );
}

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAssignedTenants(userId: number) {
    const memberships = await this.prisma.userTenants.findMany({
      where: { userId, isActive: true, tenant: { isActive: true } },
      orderBy: [{ tenant: { name: 'asc' } }, { tenantId: 'asc' }],
      select: { tenant: { select: { id: true, name: true, themeKey: true } } },
    });
    return memberships.map(({ tenant }) => tenant);
  }

  async hasActiveMembership(
    userId: number,
    tenantId: number,
  ): Promise<boolean> {
    const membership = await this.prisma.userTenants.findFirst({
      where: { userId, tenantId, isActive: true, tenant: { isActive: true } },
      select: { id: true },
    });
    return membership !== null;
  }
}
