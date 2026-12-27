import { Body, Controller, Delete, Get, Header, HttpCode, Post, Req, Res, SetMetadata } from '@nestjs/common';
import { ApiBearerAuth, ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from './authenticated-user';
import { RestoreSession } from './jwt-auth.guard';
import { SESSION_COOKIE, sessionCookieOptions } from './session-cookie';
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
  async login(
    @Body() data: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CommonResponseDTO> {
    const result = await this.authService.login(data);
    if (result.status && typeof result.data?.accessToken === 'string') {
      response.cookie(SESSION_COOKIE, result.data.accessToken, sessionCookieOptions(request));
    }
    return result;
  }

  @Get('session')
  @RestoreSession()
  @Header('Cache-Control', 'no-store')
  async restoreSession(@Req() request: Request & { user: AuthenticatedUser }): Promise<CommonResponseDTO> {
    const { email, mustChangePassword, roleKeys } = request.user;
    return {
      status: true,
      message: 'Session restored',
      data: {
        accessToken: request.headers.authorization?.slice('Bearer '.length),
        email,
        mustChangePassword,
        roleKeys: mustChangePassword ? [] : roleKeys,
        ...(mustChangePassword
          ? { tenantId: null, themeKey: null }
          : await this.authService.getCompanyContext(request.user.id)),
      },
    };
  }

  @Delete('session')
  @Public()
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  signOut(@Req() request: Request, @Res({ passthrough: true }) response: Response): void {
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions(request));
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
