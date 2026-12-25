import { ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { readSessionCookie } from './session-cookie';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import type { AuthenticatedUser } from './authenticated-user';

const SESSION_RESTORE = 'stockflow:session-restore';
export const RestoreSession = () => SetMetadata(SESSION_RESTORE, true);

const REQUIRED_ROLE = 'stockflow:required-role';
export const RequireRole = (role: string) => SetMetadata(REQUIRED_ROLE, role);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) { super(); }

  private isSessionRestore(context: ExecutionContext): boolean {
    return this.reflector.get<boolean>(SESSION_RESTORE, context.getHandler()) === true;
  }

  canActivate(context: ExecutionContext) {
    if (this.isSessionRestore(context)) {
      const request = context.switchToHttp().getRequest<Request>();
      const token = readSessionCookie(request);
      request.headers.authorization = token ? `Bearer ${token}` : undefined;
    }
    return super.canActivate(context);
  }

  handleRequest<TUser = any>(err: any, user: TUser & AuthenticatedUser, info: any, context: any): TUser {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [context.getHandler(), context.getClass()]);
    if (isPublic) return user;
    if (err || !user) throw new UnauthorizedException();
    const isTemporaryPasswordEndpoint = this.reflector.getAllAndOverride<boolean>('allowTemporaryPassword', [context.getHandler(), context.getClass()]) === true;
    if (user.mustChangePassword && !isTemporaryPasswordEndpoint && !this.isSessionRestore(context)) throw new ForbiddenException('Temporary password change required');
    if (!user.mustChangePassword && isTemporaryPasswordEndpoint) throw new ForbiddenException('Temporary password has already been changed');
    const requiredRole = this.reflector.getAllAndOverride<string>(REQUIRED_ROLE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRole && !user.roleKeys.includes(requiredRole)) throw new ForbiddenException();
    return user;
  }
}
