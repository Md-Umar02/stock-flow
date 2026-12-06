import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { UserManagementService } from './user-management.service';
import { CommonResponseDTO } from 'src/modules/common/common.dto';
import { CreateUserDto } from './user-management.dto';

@Controller('user-management')
export class UserManagementController {
      constructor(private readonly userManagementService: UserManagementService) {}

  @Post()
  @UseGuards()
  async createUser(
    @Body() data: CreateUserDto,
    @Req() req: any,
  ): Promise<CommonResponseDTO> {
    return this.userManagementService.createUser(data, req.user.id);
  }
}

