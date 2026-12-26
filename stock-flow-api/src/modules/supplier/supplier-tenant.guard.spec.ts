import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { COMMON_ROLES } from '../common/common.constants';
import {
  TenantContextGuard,
  validatedTenantId,
} from '../tenants/tenant-context.guard';
import type { TenantRequest } from '../tenants/tenant-context.guard';
import { TenantsService } from '../tenants/tenants.service';
import { SupplierTenantGuard } from './supplier-tenant.guard';

describe('SupplierTenantGuard', () => {
  function createContext(request: TenantRequest): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  it('uses the validated tenant context for a MANAGER', async () => {
    const managerCanActivate = jest.fn().mockResolvedValue(true);
    const managerContext = {
      canActivate: managerCanActivate,
    } as unknown as TenantContextGuard;
    const getAssignedTenants = jest.fn();
    const tenants = { getAssignedTenants } as unknown as TenantsService;
    const guard = new SupplierTenantGuard(tenants, managerContext);
    const request = {
      user: {
        id: 3,
        email: 'manager@example.com',
        mustChangePassword: false,
        roleKeys: [COMMON_ROLES.MANAGER],
      },
    } as unknown as TenantRequest;
    const context = createContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(managerCanActivate).toHaveBeenCalledWith(context);
    expect(getAssignedTenants).not.toHaveBeenCalled();
  });

  it('resolves ADMIN tenant from the sole active assignment, ignoring a client tenant header', async () => {
    const managerCanActivate = jest.fn();
    const managerContext = {
      canActivate: managerCanActivate,
    } as unknown as TenantContextGuard;
    const getAssignedTenants = jest.fn().mockResolvedValue([{ id: 12 }]);
    const tenants = { getAssignedTenants } as unknown as TenantsService;
    const guard = new SupplierTenantGuard(tenants, managerContext);
    const request = {
      headers: { 'x-tenant-id': '44' },
      user: {
        id: 9,
        email: 'admin@example.com',
        mustChangePassword: false,
        roleKeys: [COMMON_ROLES.ADMIN],
      },
    } as unknown as TenantRequest;

    await expect(guard.canActivate(createContext(request))).resolves.toBe(true);
    expect(request[validatedTenantId]).toBe(12);
    expect(getAssignedTenants).toHaveBeenCalledWith(9);
  });

  it('rejects STAFF with more than one active company assignment', async () => {
    const managerCanActivate = jest.fn();
    const managerContext = {
      canActivate: managerCanActivate,
    } as unknown as TenantContextGuard;
    const tenants = {
      getAssignedTenants: jest.fn().mockResolvedValue([{ id: 12 }, { id: 44 }]),
    } as unknown as TenantsService;
    const guard = new SupplierTenantGuard(tenants, managerContext);
    const request = {
      user: {
        id: 15,
        email: 'staff@example.com',
        mustChangePassword: false,
        roleKeys: [COMMON_ROLES.STAFF],
      },
    } as unknown as TenantRequest;

    await expect(
      guard.canActivate(createContext(request)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
