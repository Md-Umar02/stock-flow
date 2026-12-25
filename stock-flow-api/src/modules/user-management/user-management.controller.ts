import { Body, Controller, Get, Header, Post, Req } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { RequireRole } from '../auth/jwt-auth.guard';
import { COMMON_ROLES } from '../common/common.constants';
import { CommonResponseDTO } from '../common/common.dto';
import { CreateUserDto } from './user-management.dto';
import { UserManagementService } from './user-management.service';

@ApiBearerAuth()
@RequireRole(COMMON_ROLES.ADMIN)
@Controller('user-management')
export class UserManagementController {
  constructor(private readonly userManagementService: UserManagementService) {}

  @Post('save')
  @Header('Cache-Control', 'no-store')
  async createUser(
    @Body() data: CreateUserDto,
    @Req() req: Request & { user: AuthenticatedUser },
  ): Promise<CommonResponseDTO> {
    return this.userManagementService.createUser(data, req.user.id);
  }

  @Get('fetch')
  @Header('Cache-Control', 'no-store')
  async getUsers(
    @Req() req: Request & { user: AuthenticatedUser },
  ): Promise<CommonResponseDTO> {
    return this.userManagementService.getUsers(req.user.id);
  }

  @Get('roles')
  @Header('Cache-Control', 'no-store')
  async getRoles(
    @Req() req: Request & { user: AuthenticatedUser },
  ): Promise<CommonResponseDTO> {
    return this.userManagementService.getRoles(req.user.id);
  }

  @Get('companies')
  @Header('Cache-Control', 'no-store')
  async getCompanies(
    @Req() req: Request & { user: AuthenticatedUser },
  ): Promise<CommonResponseDTO> {
    return this.userManagementService.getCompanies(req.user.id);
  }
}
