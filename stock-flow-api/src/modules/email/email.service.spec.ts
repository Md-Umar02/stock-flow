import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import { ApiLogger } from '../../logger/logger.service';
import { EmailService } from './email.service';

jest.mock('nodemailer');

describe('EmailService', () => {
  const settings = {
    EMAIL_ENABLED: 'true',
    SMTP_HOST: 'smtp.example.com',
    SMTP_PORT: '2525',
    SMTP_USER: 'test-user',
    SMTP_PASSWORD: 'test-smtp-password',
    SMTP_FROM: 'no-reply@example.com',
    FRONTEND_URL: 'http://localhost:5173',
  };
  const details = {
    name: 'Jamie <Admin> & "Team"',
    email: 'jamie@example.com',
    temporaryPassword: "test-secret<'",
    role: '<script>alert(1)</script>',
  };
  const message = { to: details.email, subject: 'Test', html: '<p>Test</p>' };
  const logger = new ApiLogger();
  const logError = jest.spyOn(logger, 'error').mockImplementation(() => {});
  const sendMail = jest.fn<Promise<{ accepted: string[] }>, [unknown]>();
  const transportFactory = jest.mocked(createTransport);

  function createService(overrides: Partial<typeof settings> = {}) {
    return new EmailService(
      new ConfigService({ ...settings, ...overrides }),
      logger,
    );
  }

  beforeEach(() => {
    jest.clearAllMocks();
    transportFactory.mockImplementation(
      jest.fn().mockReturnValue({ sendMail }),
    );
    sendMail.mockResolvedValue({ accepted: [details.email] });
  });

  it('reuses the transporter and submits both email formats with escaped HTML', async () => {
    const service = createService();

    await expect(service.sendWelcomeEmail(details)).resolves.toEqual({
      status: 'ACCEPTED',
    });
    await expect(service.sendEmail(message)).resolves.toEqual({
      status: 'ACCEPTED',
    });
    expect(transportFactory).toHaveBeenCalledTimes(1);
    expect(transportFactory).toHaveBeenCalledWith(
      expect.objectContaining({ port: 2525, secure: false, requireTLS: true }),
      expect.objectContaining({ from: settings.SMTP_FROM }),
    );
    const [email] = sendMail.mock.calls[0] as [{ html: string; text: string }];
    expect(email).toMatchObject({
      to: { name: '', address: details.email },
      subject: 'Welcome to StockFlow - Your Account Credentials',
    });
    expect(email.html).toContain('Jamie &lt;Admin&gt; &amp; &quot;Team&quot;');
    expect(email.html).toContain('test-secret&lt;&#39;');
    expect(email.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('href="http://localhost:5173/login"');
    expect(email.text).toContain(details.temporaryPassword);
    expect(email.text).toContain('http://localhost:5173/login');
    expect(logError).not.toHaveBeenCalled();
  });

  it('uses implicit TLS on port 465', () => {
    createService({ SMTP_PORT: '465' });
    expect(transportFactory).toHaveBeenCalledWith(
      expect.objectContaining({ port: 465, secure: true, requireTLS: false }),
      expect.anything(),
    );
  });

  it('reports SMTP connection failures with a sanitized log', async () => {
    const service = createService();
    sendMail.mockRejectedValueOnce(
      new Error(
        `ECONNECTION: ${settings.SMTP_PASSWORD} ${details.temporaryPassword}`,
      ),
    );
    await expect(service.sendWelcomeEmail(details)).resolves.toEqual({
      status: 'FAILED',
    });
    expect(logError.mock.calls).toEqual([['SMTP submission failed']]);
  });

  it('reports failure when SMTP accepts no recipients', async () => {
    sendMail.mockResolvedValueOnce({ accepted: [] });
    await expect(createService().sendEmail(message)).resolves.toEqual({
      status: 'FAILED',
    });
  });

  it.each([
    ['EMAIL_ENABLED', 'yes'],
    ['SMTP_HOST', ''],
    ['SMTP_PORT', '0'],
    ['SMTP_PORT', '2525.5'],
    ['SMTP_PORT', '65536'],
    ['SMTP_USER', ' '],
    ['SMTP_PASSWORD', ''],
    ['SMTP_FROM', 'invalid'],
    ['FRONTEND_URL', 'javascript:alert(1)'],
  ] as const)('rejects invalid %s when starting', (key, value) => {
    expect(() => createService({ [key]: value })).toThrow(key);
    expect(transportFactory).not.toHaveBeenCalled();
  });

  it('skips email without initializing a transporter when disabled', async () => {
    const service = createService({ EMAIL_ENABLED: 'false', SMTP_HOST: '' });
    await expect(service.sendEmail(message)).resolves.toEqual({
      status: 'SKIPPED',
    });
    await expect(service.sendWelcomeEmail(details)).resolves.toEqual({
      status: 'SKIPPED',
    });
    expect(transportFactory).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
});
