import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { COMMON_ROLES } from '../common/common.constants';
import {
  TenantContextGuard,
  validatedTenantId,
} from '../tenants/tenant-context.guard';
import type { TenantRequest } from '../tenants/tenant-context.guard';
import { canSwitchCompanies, TenantsService } from '../tenants/tenants.service';

@Injectable()
export class SupplierTenantGuard implements CanActivate {
  constructor(
    private readonly tenants: TenantsService,
    private readonly managerContext: TenantContextGuard,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const user = request.user;
    if (!user) throw new UnauthorizedException();
    if (user.mustChangePassword) throw new ForbiddenException();

    if (canSwitchCompanies(user.roleKeys)) {
      return this.managerContext.canActivate(context);
    }
    if (
      !user.roleKeys.some(
        (role) => role === COMMON_ROLES.ADMIN || role === COMMON_ROLES.STAFF,
      )
    ) {
      throw new ForbiddenException();
    }

    const companies = await this.tenants.getAssignedTenants(user.id);
    if (companies.length !== 1) {
      throw new ForbiddenException(
        'Supplier access requires exactly one active company assignment',
      );
    }
    request[validatedTenantId] = companies[0].id;
    return true;
  }
}
