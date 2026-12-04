import { AsyncLocalStorage } from 'node:async_hooks';
import { isIP } from 'node:net';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';

export interface AuditContext {
  userId?: string;
  ipAddress?: string;
  userAgent?: string;
}

export const auditContext = new AsyncLocalStorage<AuditContext>();

// Makes the actor available to AuditService without passing it through every
// service method. Interceptors run after guards, so request.user is set.
@Injectable()
export class AuditContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    // The inet column rejects IPv6 zone suffixes such as %eth0
    const ip: string | undefined = request.ip?.split('%')[0];

    const store: AuditContext = {
      userId: request.user?.id,
      ipAddress: ip && isIP(ip) ? ip : undefined,
      userAgent: request.headers?.['user-agent'],
    };

    return new Observable((subscriber) =>
      auditContext.run(store, () => next.handle().subscribe(subscriber)),
    );
  }
}
