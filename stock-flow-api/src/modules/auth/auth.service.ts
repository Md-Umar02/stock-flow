import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { CommonResponseDTO } from '../common/common.dto';
import { activeRoleSelection } from './authenticated-user';
import { LoginDto } from './dto/login.dto';
import { ChangeTemporaryPasswordDto } from './dto/change-temporary-password.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private warnedAboutMissingThemeColumn = false;

  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async login(data: LoginDto): Promise<CommonResponseDTO> {
    const user = await this.prisma.users.findUnique({
      where: { email: data.email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        isActive: true,
        mustChangePassword: true,
        passwordChangedAt: true,
        userRoles: activeRoleSelection,
      },
    });
    if (!user || !user.isActive || !(await bcrypt.compare(data.password, user.passwordHash))) {
      return { status: false, message: 'Invalid email or password' };
    }
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      mustChangePassword: user.mustChangePassword,
      passwordChangedAt: user.passwordChangedAt?.toISOString() ?? null,
    });
    return {
      status: true,
      message: 'Login successful',
      data: {
        accessToken,
        email: user.email,
        mustChangePassword: user.mustChangePassword,
        roleKeys: user.mustChangePassword ? [] : user.userRoles.map(({ role }) => role.titleKey),
        ...(user.mustChangePassword ? { tenantId: null, themeKey: null } : await this.getCompanyContext(user.id)),
      },
    };
  }

  async getCompanyContext(userId: number): Promise<{ tenantId: number | null; themeKey: string | null }> {
    const membershipFilter = { userId, isActive: true, tenant: { isActive: true } };
    try {
      const memberships = await this.prisma.userTenants.findMany({
        where: membershipFilter,
        select: { tenant: { select: { id: true, themeKey: true } } },
        take: 2,
      });
      return memberships.length === 1
        ? { tenantId: memberships[0].tenant.id, themeKey: memberships[0].tenant.themeKey }
        : { tenantId: null, themeKey: null };
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2022') {
        throw error;
      }

      // The pg adapter does not always name the missing column. Verify that
      // the membership query still works when it omits only the theme data.
      const memberships = await this.prisma.userTenants.findMany({
        where: membershipFilter,
        select: { tenant: { select: { id: true } } },
        take: 2,
      });
      if (!this.warnedAboutMissingThemeColumn) {
        this.logger.warn('Company theme storage is unavailable. Check migration 20261225123000_add_tenant_theme_key.');
        this.warnedAboutMissingThemeColumn = true;
      }
      return memberships.length === 1
        ? { tenantId: memberships[0].tenant.id, themeKey: null }
        : { tenantId: null, themeKey: null };
    }
  }

  async changeTemporaryPassword(data: ChangeTemporaryPasswordDto, loggedInUserId: number): Promise<CommonResponseDTO> {
    const { currentPassword, newPassword, confirmPassword } = data;
    if (newPassword !== confirmPassword) return { status: false, message: 'New password and confirm password do not match' };
    if (Buffer.byteLength(newPassword, 'utf8') > 72) return { status: false, message: 'New password must not exceed 72 UTF-8 bytes' };
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/[0-9]/.test(newPassword) || !/[^A-Za-z0-9]/.test(newPassword)) {
      return { status: false, message: 'New password must contain uppercase, lowercase, number, and special character' };
    }

    const user = await this.prisma.users.findUnique({
      where: { id: loggedInUserId },
      select: { id: true, passwordHash: true, isActive: true, mustChangePassword: true },
    });
    if (!user) return { status: false, message: 'User not found' };
    if (!user.isActive) return { status: false, message: 'User account is inactive' };
    if (!user.mustChangePassword) return { status: false, message: 'Temporary password has already been changed' };
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) return { status: false, message: 'Current password is incorrect' };
    if (await bcrypt.compare(newPassword, user.passwordHash)) return { status: false, message: 'New password must differ from current password' };

    const passwordHash = await bcrypt.hash(newPassword, 12);
    const result = await this.prisma.users.updateMany({
      where: { id: loggedInUserId, isActive: true, mustChangePassword: true, passwordHash: user.passwordHash },
      data: { passwordHash, mustChangePassword: false, passwordChangedAt: new Date() },
    });
    if (result.count !== 1) return { status: false, message: 'Temporary password has already been changed' };
    return { status: true, message: 'Temporary password changed successfully' };
  }
}
