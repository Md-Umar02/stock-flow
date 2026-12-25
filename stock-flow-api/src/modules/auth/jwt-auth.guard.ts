import {
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { readSessionCookie } from './session-cookie';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

import type { AuthenticatedUser } from './authenticated-user';

const SESSION_RESTORE = 'stockflow:session-restore';
export const RestoreSession = () => SetMetadata(SESSION_RESTORE, true);

const REQUIRED_ROLE = 'stockflow:required-role';
export const RequireRole = (...roles: string[]) =>
  SetMetadata(REQUIRED_ROLE, roles);

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  private isSessionRestore(context: ExecutionContext): boolean {
    return (
      this.reflector.get<boolean>(SESSION_RESTORE, context.getHandler()) ===
      true
    );
  }

  canActivate(context: ExecutionContext) {
    if (this.isSessionRestore(context)) {
      const request = context.switchToHttp().getRequest<Request>();
      const token = readSessionCookie(request);
      request.headers.authorization = token ? `Bearer ${token}` : undefined;
    }
    return super.canActivate(context);
  }

  handleRequest<TUser = any>(
    err: unknown,
    user: TUser & AuthenticatedUser,
    _info: unknown,
    context: ExecutionContext,
  ): TUser {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return user;
    if (err || !user) throw new UnauthorizedException();
    const isTemporaryPasswordEndpoint =
      this.reflector.getAllAndOverride<boolean>('allowTemporaryPassword', [
        context.getHandler(),
        context.getClass(),
      ]) === true;
    if (
      user.mustChangePassword &&
      !isTemporaryPasswordEndpoint &&
      !this.isSessionRestore(context)
    )
      throw new ForbiddenException('Temporary password change required');
    if (!user.mustChangePassword && isTemporaryPasswordEndpoint)
      throw new ForbiddenException(
        'Temporary password has already been changed',
      );
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_ROLE,
      [context.getHandler(), context.getClass()],
    );
    if (
      requiredRoles &&
      !requiredRoles.some((role) => user.roleKeys.includes(role))
    )
      throw new ForbiddenException();
    return user;
  }
}
