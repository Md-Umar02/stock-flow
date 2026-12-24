import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import {
  createTransport,
  type SMTPSentMessageInfo,
  type SMTPTransportOptions,
  type Transporter,
} from 'nodemailer';
import { ApiLogger } from '../../logger/logger.service';
import type {
  EmailDeliveryResult,
  EmailOptions,
} from './interfaces/email-options.interface';
import {
  welcomeUserTemplate,
  type WelcomeUserDetails,
} from './templates/welcome-user.template';

@Injectable()
export class EmailService {
  private readonly transporter?: Transporter<
    SMTPSentMessageInfo,
    SMTPTransportOptions
  >;
  private readonly loginUrl?: string;

  constructor(
    config: ConfigService,
    private readonly logger: ApiLogger,
  ) {
    const emailEnabled = config.get<string>('EMAIL_ENABLED', 'false').trim();
    if (emailEnabled === 'false') return;
    if (emailEnabled !== 'true') {
      throw new Error('EMAIL_ENABLED must be true or false');
    }

    const host = config.get<string>('SMTP_HOST')?.trim();
    const portValue = config.get<string>('SMTP_PORT')?.trim() ?? '';
    const port = Number(portValue);
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASSWORD');
    const from = config.get<string>('SMTP_FROM')?.trim();

    if (!host) throw new Error('SMTP_HOST is required when email is enabled');
    if (!/^\d+$/.test(portValue) || port < 1 || port > 65535) {
      throw new Error('SMTP_PORT must be an integer from 1 to 65535');
    }
    if (!user?.trim() || !pass?.trim()) {
      throw new Error(
        'SMTP_USER and SMTP_PASSWORD are required when email is enabled',
      );
    }
    if (!from || !isEmail(from)) {
      throw new Error('SMTP_FROM must be a valid email address');
    }

    const frontendUrl = config.get<string>('FRONTEND_URL')?.trim() ?? '';
    const frontend = URL.canParse(frontendUrl) ? new URL(frontendUrl) : null;
    if (
      !frontend ||
      !['http:', 'https:'].includes(frontend.protocol) ||
      frontend.username ||
      frontend.password
    ) {
      throw new Error(
        'FRONTEND_URL must be an absolute HTTP or HTTPS URL without credentials',
      );
    }
    this.loginUrl = new URL('/login', frontend).href;

    const secure = port === 465;
    this.transporter = createTransport(
      {
        host,
        port,
        secure,
        requireTLS: !secure,
        auth: { user, pass },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      },
      { from, disableFileAccess: true, disableUrlAccess: true },
    );
  }

  async sendWelcomeEmail(
    details: WelcomeUserDetails,
  ): Promise<EmailDeliveryResult> {
    if (!this.loginUrl) return { status: 'SKIPPED' };
    return this.sendEmail(welcomeUserTemplate(details, this.loginUrl));
  }

  async sendEmail(options: EmailOptions): Promise<EmailDeliveryResult> {
    if (!this.transporter) return { status: 'SKIPPED' };

    try {
      const result = await this.transporter.sendMail({
        ...options,
        to: { name: '', address: options.to },
      });
      if (result.accepted.length > 0) return { status: 'ACCEPTED' };
      this.logger.error(
        'SMTP submission completed without accepting a recipient',
      );
    } catch {
      this.logger.error('SMTP submission failed');
    }

    return { status: 'FAILED' };
  }
}
