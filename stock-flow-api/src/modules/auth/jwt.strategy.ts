import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { activeRoleSelection } from './authenticated-user';
import type { AuthenticatedUser } from './authenticated-user';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET environment variable is required');
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), ignoreExpiration: false, secretOrKey: secret });
  }

  async validate(payload: { sub: number; mustChangePassword: boolean; passwordChangedAt: string | null }): Promise<AuthenticatedUser> {
    if (!Number.isInteger(payload.sub)) throw new UnauthorizedException();
    const user = await this.prisma.users.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        isActive: true,
        mustChangePassword: true,
        passwordChangedAt: true,
        userRoles: activeRoleSelection,
      },
    });
    if (!user || !user.isActive || user.mustChangePassword !== payload.mustChangePassword) throw new UnauthorizedException();
    const currentPasswordChangedAt = user.passwordChangedAt?.toISOString() ?? null;
    if (payload.passwordChangedAt !== currentPasswordChangedAt) throw new UnauthorizedException();
    return {
      id: user.id,
      email: user.email,
      mustChangePassword: user.mustChangePassword,
      roleKeys: user.userRoles.map(({ role }) => role.titleKey),
    };
  }
}
