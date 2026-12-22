import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { UserManagementService } from './user-management.service';
import { CommonResponseDTO } from '../common/common.dto';
import { CreateUserDto } from './user-management.dto';

@ApiBearerAuth()
@Controller('user-management')
export class UserManagementController {
      constructor(private readonly userManagementService: UserManagementService) {}

  @Post('/save')
  @UseGuards()
  async createUser(
    @Body() data: CreateUserDto,
    @Req() req: any,
  ): Promise<CommonResponseDTO> {
    return this.userManagementService.createUser(data, 1);
  }

  @Get('/fetch')
  async getUsers(): Promise<CommonResponseDTO> {
    return this.userManagementService.getUsers();
  }
}

