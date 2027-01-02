import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

/** Sends email when SMTP_HOST is set. Without it, `enabled` is false. */
@Injectable()
export class MailService {
  private readonly transport: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    const port = Number(config.get<string>('SMTP_PORT') || 587);
    const user = config.get<string>('SMTP_USER');
    this.from = config.get<string>('MAIL_FROM') || user || 'Ever After <no-reply@localhost>';
    this.transport = host
      ? createTransport({
          host,
          port,
          secure: port === 465,
          auth: user ? { user, pass: config.get<string>('SMTP_PASSWORD') } : undefined,
        })
      : null;
  }

  get enabled(): boolean {
    return this.transport !== null;
  }

  async send(to: string, subject: string, text: string): Promise<void> {
    await this.transport!.sendMail({ from: this.from, to, subject, text });
  }
}
