import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService temporary password change', () => {
  let service: AuthService;
  const prisma = { users: { findUnique: jest.fn(), updateMany: jest.fn() } };
  const jwt = { signAsync: jest.fn() };
  const oldHash = '$2b$12$existing';
  const data = { currentPassword: 'TemporaryPassword1!', newPassword: 'NewSecurePassword2@', confirmPassword: 'NewSecurePassword2@' };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(prisma as any, jwt as any);
    prisma.users.findUnique.mockResolvedValue({ id: 7, passwordHash: oldHash, isActive: true, mustChangePassword: true });
    prisma.users.updateMany.mockResolvedValue({ count: 1 });
    jest.spyOn(bcrypt, 'compare').mockImplementation(async (plain) => plain === data.currentPassword);
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('new-hash' as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it('hashes the new password and conditionally clears the temporary flag', async () => {
    await expect(service.changeTemporaryPassword(data, 7)).resolves.toEqual({ status: true, message: 'Temporary password changed successfully' });
    expect(prisma.users.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 7, isActive: true, mustChangePassword: true, passwordHash: oldHash },
      data: expect.objectContaining({ passwordHash: 'new-hash', mustChangePassword: false, passwordChangedAt: expect.any(Date) }),
    }));
  });

  it('rejects incorrect current passwords', async () => {
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    await expect(service.changeTemporaryPassword(data, 7)).resolves.toMatchObject({ status: false, message: 'Current password is incorrect' });
    expect(prisma.users.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a mismatch and invalidates a concurrent stale request', async () => {
    await expect(service.changeTemporaryPassword({ ...data, confirmPassword: 'different' }, 7)).resolves.toMatchObject({ status: false, message: 'New password and confirm password do not match' });
    prisma.users.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.changeTemporaryPassword(data, 7)).resolves.toMatchObject({ status: false, message: 'Temporary password has already been changed' });
  });
});
