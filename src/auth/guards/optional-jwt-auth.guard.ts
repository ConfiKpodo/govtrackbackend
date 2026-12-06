import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Lets anonymous requests through. A token that is sent must still be valid, so
// that nobody is silently treated as anonymous
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest();

    return headers.authorization ? super.canActivate(context) : true;
  }
}
