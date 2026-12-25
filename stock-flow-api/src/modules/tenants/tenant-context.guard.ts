import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { canSwitchCompanies, TenantsService } from './tenants.service';

export const validatedTenantId = Symbol('validatedTenantId');

export interface TenantRequest extends Request {
  user?: AuthenticatedUser;
  [validatedTenantId]?: number;
}

@Injectable()
export class TenantContextGuard implements CanActivate {
  constructor(private readonly tenantsService: TenantsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const user = request.user;
    if (!user) throw new UnauthorizedException();
    if (user.mustChangePassword || !canSwitchCompanies(user.roleKeys)) {
      throw new ForbiddenException();
    }

    const header = request.headers['x-tenant-id'];
    const tenantId = Number(header);
    if (
      typeof header !== 'string' ||
      !/^[1-9][0-9]*$/.test(header) ||
      tenantId > 2147483647
    ) {
      throw new BadRequestException('X-Tenant-Id must be a positive tenant ID');
    }

    if (!(await this.tenantsService.hasActiveMembership(user.id, tenantId))) {
      throw new ForbiddenException('You do not have access to this company');
    }

    request[validatedTenantId] = tenantId;
    return true;
  }
}
