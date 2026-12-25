import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { TenantContextGuard, validatedTenantId } from './tenant-context.guard';
import type { TenantRequest } from './tenant-context.guard';
import { TenantsService } from './tenants.service';

describe('TenantContextGuard', () => {
  const hasActiveMembership = jest.fn<Promise<boolean>, [number, number]>();
  const guard = new TenantContextGuard({
    hasActiveMembership,
  } as unknown as TenantsService);

  type RequestFixture = Pick<
    TenantRequest,
    'headers' | 'user' | typeof validatedTenantId
  >;

  function createRequest(header?: string): RequestFixture {
    return {
      headers: { 'x-tenant-id': header },
      user: {
        id: 7,
        email: 'manager@example.invalid',
        roleKeys: ['manager'],
        mustChangePassword: false,
      },
    };
  }

  function contextFor(request: RequestFixture): ExecutionContext {
    return {
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => hasActiveMembership.mockReset());

  it('passes the authorized tenant ID from an active membership', async () => {
    hasActiveMembership.mockResolvedValue(true);
    const request = createRequest('23');
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(hasActiveMembership).toHaveBeenCalledWith(7, 23);
    expect(request[validatedTenantId]).toBe(23);
  });

  it('rejects a tenant without an active membership and leaves no tenant context', async () => {
    hasActiveMembership.mockResolvedValue(false);
    const request = createRequest('23');
    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(request[validatedTenantId]).toBeUndefined();
  });

  it.each([undefined, '', '0', '2147483648', '1.5'])(
    'rejects an invalid header (%s)',
    async (value) => {
      await expect(
        guard.canActivate(contextFor(createRequest(value))),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(hasActiveMembership).not.toHaveBeenCalled();
    },
  );

  it('requires an authenticated manager with a normal session', async () => {
    const request = createRequest('23');
    request.user = undefined;
    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    request.user = {
      id: 7,
      email: 'manager@example.invalid',
      roleKeys: ['admin'],
      mustChangePassword: false,
    };
    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    request.user = {
      id: 7,
      email: 'manager@example.invalid',
      roleKeys: ['manager'],
      mustChangePassword: true,
    };
    await expect(guard.canActivate(contextFor(request))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(hasActiveMembership).not.toHaveBeenCalled();
  });

  it.each(['admin', 'staff'])(
    'rejects switching when the manager also has %s',
    async (role) => {
      const request = createRequest('23');
      request.user?.roleKeys.push(role);
      await expect(
        guard.canActivate(contextFor(request)),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(hasActiveMembership).not.toHaveBeenCalled();
    },
  );
});
