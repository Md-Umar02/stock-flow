import {
  Controller,
  ForbiddenException,
  Get,
  Header,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { RequireRole } from '../auth/jwt-auth.guard';
import { COMMON_ROLES } from '../common/common.constants';
import { canSwitchCompanies, TenantsService } from './tenants.service';

@ApiBearerAuth()
@RequireRole(COMMON_ROLES.MANAGER)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('my-tenants')
  @Header('Cache-Control', 'no-store')
  async getMyTenants(@Req() req: Request & { user: AuthenticatedUser }) {
    if (!canSwitchCompanies(req.user.roleKeys)) throw new ForbiddenException();
    return {
      status: true,
      message: 'Companies retrieved successfully',
      data: await this.tenantsService.getAssignedTenants(req.user.id),
    };
  }
}
