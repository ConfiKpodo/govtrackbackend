import { ConfigService } from '@nestjs/config';
import {
  FileMailTransport,
  LogMailTransport,
  SmtpTransport,
} from '@nestjs/mail';

function transportFor(config: ConfigService) {
  const url = config.get<string>('SMTP_URL');

  if (url) {
    return new SmtpTransport({ url });
  }

  // Without a mail server nothing is delivered. A reset link gives access to an
  // account, so in production the message body is not kept anywhere
  if (config.get<string>('NODE_ENV') === 'production') {
    return new LogMailTransport({ body: false });
  }

  return new FileMailTransport({ directory: '.mail' });
}

export function mailOptions(config: ConfigService) {
  return {
    transport: transportFor(config),
    from:
      config.get<string>('MAIL_FROM') || 'GovTrack Ghana <no-reply@localhost>',
  };
}
