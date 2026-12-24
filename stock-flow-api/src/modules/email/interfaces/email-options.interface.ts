export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export type EmailDeliveryStatus = 'ACCEPTED' | 'FAILED' | 'SKIPPED';

export interface EmailDeliveryResult {
  status: EmailDeliveryStatus;
}
