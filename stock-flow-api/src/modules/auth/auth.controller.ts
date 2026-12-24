import { Body, Controller, Header, Post, Req, SetMetadata } from '@nestjs/common';
import { ApiBearerAuth, ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { ChangeTemporaryPasswordDto } from './dto/change-temporary-password.dto';
import { LoginDto } from './dto/login.dto';
import { CommonResponseDTO } from '../common/common.dto';
import { Public } from './public.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @Public()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Log in and receive a normal or restricted JWT' })
  @ApiOkResponse({ description: 'Login result; temporary-password users receive mustChangePassword=true' })
  async login(@Body() data: LoginDto): Promise<CommonResponseDTO> {
    return this.authService.login(data);
  }

  @Post('change-temporary-password')
  @SetMetadata('allowTemporaryPassword', true)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Change a temporary password', description: 'Requires a temporary-password JWT. The user ID is taken from the authenticated token.' })
  @ApiOkResponse({ description: 'Password change result' })
  @ApiBadRequestResponse({ description: 'Invalid request or password requirements not met' })
  @ApiUnauthorizedResponse({ description: 'Missing, invalid, expired, or stale token' })
  async changeTemporaryPassword(@Body() data: ChangeTemporaryPasswordDto, @Req() req: any): Promise<CommonResponseDTO> {
    if (!req.user.mustChangePassword) return { status: false, message: 'Temporary password has already been changed' };
    return this.authService.changeTemporaryPassword(data, req.user.id);
  }
}
