import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { RequireRole } from '../auth/jwt-auth.guard';
import { COMMON_ROLES } from '../common/common.constants';
import { CommonResponseDTO } from '../common/common.dto';
import { CurrentTenantId } from '../tenants/current-tenant-id.decorator';
import {
  CreateSupplierDto,
  SupplierIdDto,
  SupplierStatusDto,
  UpdateSupplierDto,
} from './supplier.dto';
import { SupplierService } from './supplier.service';
import { SupplierTenantGuard } from './supplier-tenant.guard';

type SupplierRequest = Request & { user: AuthenticatedUser };

@ApiTags('Suppliers')
@ApiBearerAuth()
@UseGuards(SupplierTenantGuard)
@RequireRole(COMMON_ROLES.ADMIN)
@Controller('suppliers')
export class SupplierController {
  constructor(private readonly suppliers: SupplierService) {}

  @Post()
  @ApiOperation({ summary: 'Create a supplier in the administrator’s company' })
  create(
    @CurrentTenantId() tenantId: number,
    @Req() request: SupplierRequest,
    @Body() body: CreateSupplierDto,
  ): Promise<CommonResponseDTO> {
    return this.suppliers.create(tenantId, request.user.id, body);
  }

  @Get('list')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'List suppliers and status counts for the company' })
  list(@CurrentTenantId() tenantId: number): Promise<CommonResponseDTO> {
    return this.suppliers.list(tenantId);
  }

  @Get('dropdown')
  @Header('Cache-Control', 'no-store')
  @RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.MANAGER, COMMON_ROLES.STAFF)
  @ApiOperation({ summary: 'List active suppliers for the selected company' })
  @ApiHeader({
    name: 'X-Tenant-Id',
    required: false,
    description:
      'Required for MANAGER. ADMIN and STAFF use their assigned company.',
  })
  dropdown(@CurrentTenantId() tenantId: number): Promise<CommonResponseDTO> {
    return this.suppliers.dropdown(tenantId);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.MANAGER, COMMON_ROLES.STAFF)
  @ApiOperation({ summary: 'Read a supplier in the authorized company' })
  get(
    @CurrentTenantId() tenantId: number,
    @Param() params: SupplierIdDto,
  ): Promise<CommonResponseDTO> {
    return this.suppliers.get(tenantId, params.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a supplier in the administrator’s company' })
  update(
    @CurrentTenantId() tenantId: number,
    @Param() params: SupplierIdDto,
    @Req() request: SupplierRequest,
    @Body() body: UpdateSupplierDto,
  ): Promise<CommonResponseDTO> {
    return this.suppliers.update(tenantId, params.id, request.user.id, body);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Activate or deactivate a supplier in the administrator’s company',
  })
  status(
    @CurrentTenantId() tenantId: number,
    @Param() params: SupplierIdDto,
    @Req() request: SupplierRequest,
    @Body() body: SupplierStatusDto,
  ): Promise<CommonResponseDTO> {
    return this.suppliers.updateStatus(
      tenantId,
      params.id,
      request.user.id,
      body.isActive,
    );
  }
}
