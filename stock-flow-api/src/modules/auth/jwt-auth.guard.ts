import { ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import type { AuthenticatedUser } from './authenticated-user';

const REQUIRED_ROLE = 'stockflow:required-role';
export const RequireRole = (role: string) => SetMetadata(REQUIRED_ROLE, role);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) { super(); }

  handleRequest<TUser = any>(err: any, user: TUser & AuthenticatedUser, info: any, context: any): TUser {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [context.getHandler(), context.getClass()]);
    if (isPublic) return user;
    if (err || !user) throw new UnauthorizedException();
    const isTemporaryPasswordEndpoint = this.reflector.getAllAndOverride<boolean>('allowTemporaryPassword', [context.getHandler(), context.getClass()]) === true;
    if (user.mustChangePassword && !isTemporaryPasswordEndpoint) throw new ForbiddenException('Temporary password change required');
    if (!user.mustChangePassword && isTemporaryPasswordEndpoint) throw new ForbiddenException('Temporary password has already been changed');
    const requiredRole = this.reflector.getAllAndOverride<string>(REQUIRED_ROLE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRole && !user.roleKeys.includes(requiredRole)) throw new ForbiddenException();
    return user;
  }
}
