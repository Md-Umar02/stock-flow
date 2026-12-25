import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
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
  CreateHubLocationDto,
  HubIdDto,
  HubStatusDto,
  ListHubLocationsDto,
  UpdateHubLocationDto,
} from './hub-locations.dto';
import { HubLocationsService } from './hub-locations.service';
import { HubTenantGuard } from './hub-tenant.guard';

type HubRequest = Request & { user: AuthenticatedUser };

@ApiTags('Hub Locations')
@ApiBearerAuth()
@UseGuards(HubTenantGuard)
@RequireRole(COMMON_ROLES.ADMIN)
@Controller('hub-locations')
export class HubLocationsController {
  constructor(private readonly hubs: HubLocationsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a hub in the administrator’s company' })
  create(
    @CurrentTenantId() tenantId: number,
    @Req() request: HubRequest,
    @Body() body: CreateHubLocationDto,
  ): Promise<CommonResponseDTO> {
    return this.hubs.create(tenantId, request.user.id, body);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'List and filter company hubs with company-wide summary counts',
  })
  list(
    @CurrentTenantId() tenantId: number,
    @Query() query: ListHubLocationsDto,
  ): Promise<CommonResponseDTO> {
    return this.hubs.list(tenantId, query);
  }

  @Get('dropdown')
  @Header('Cache-Control', 'no-store')
  @RequireRole(COMMON_ROLES.ADMIN, COMMON_ROLES.STAFF, COMMON_ROLES.MANAGER)
  @ApiOperation({ summary: 'List active hubs for the authorized company' })
  @ApiHeader({
    name: 'X-Tenant-Id',
    required: false,
    description:
      'Required for managers. ADMIN and STAFF use their assigned company.',
  })
  dropdown(@CurrentTenantId() tenantId: number): Promise<CommonResponseDTO> {
    return this.hubs.dropdown(tenantId);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Read a hub in the administrator’s company' })
  get(
    @CurrentTenantId() tenantId: number,
    @Param() params: HubIdDto,
  ): Promise<CommonResponseDTO> {
    return this.hubs.get(tenantId, params.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit a hub in the administrator’s company' })
  update(
    @CurrentTenantId() tenantId: number,
    @Param() params: HubIdDto,
    @Req() request: HubRequest,
    @Body() body: UpdateHubLocationDto,
  ): Promise<CommonResponseDTO> {
    return this.hubs.update(tenantId, params.id, request.user.id, body);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Activate or deactivate a hub in the administrator’s company',
  })
  status(
    @CurrentTenantId() tenantId: number,
    @Param() params: HubIdDto,
    @Req() request: HubRequest,
    @Body() body: HubStatusDto,
  ): Promise<CommonResponseDTO> {
    return this.hubs.update(tenantId, params.id, request.user.id, body);
  }
}
