import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) { super(); }

  handleRequest<TUser = any>(err: any, user: TUser & { mustChangePassword?: boolean }, info: any, context: any): TUser {
    const request = context.switchToHttp().getRequest();
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [context.getHandler(), context.getClass()]);
    if (isPublic) return user;
    if (err || !user) throw new UnauthorizedException();
    const isTemporaryPasswordEndpoint = this.reflector.getAllAndOverride<boolean>('allowTemporaryPassword', [context.getHandler(), context.getClass()]) === true;
    if (user.mustChangePassword && !isTemporaryPasswordEndpoint) throw new ForbiddenException('Temporary password change required');
    if (!user.mustChangePassword && isTemporaryPasswordEndpoint) throw new ForbiddenException('Temporary password has already been changed');
    return user;
  }
}
