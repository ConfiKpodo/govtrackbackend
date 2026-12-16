import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Controller, Post, Body, Patch, HttpCode } from '@nestjs/common';

import { Throttle } from '@nestjs/throttler';
import { AUTH_RATE_LIMIT } from '../common/rate-limits.js';
import { AuthService } from './auth.service.js';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../common/guards/permissions.guard.js';
import { Permissions } from '../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { PasswordResetService } from './password-reset.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  // REGISTER
  @Post('register')
  @Throttle(AUTH_RATE_LIMIT)
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users.create')
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Self-registration is not allowed. A signed-in user with the ' +
      'users.create permission registers the account.',
  })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // LOGIN
  @Post('login')
  @Throttle(AUTH_RATE_LIMIT)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('forgot-password')
  @HttpCode(200)
  @Throttle(AUTH_RATE_LIMIT)
  @ApiOperation({
    summary: 'Email a password reset link',
    description:
      'Sends a link that works once and expires after 30 minutes. The link ' +
      'opens the frontend page set in PASSWORD_RESET_URL, with the token in ' +
      'the URL fragment (#token=...). The response is the same whether or ' +
      'not the address has an account.',
  })
  @ApiOkResponse({
    description: 'The request was accepted',
    schema: {
      example: {
        message:
          'If that email address has an account, a password reset link has been sent',
      },
    },
  })
  @ApiBadRequestResponse({ description: 'Not a valid email address' })
  @ApiTooManyRequestsResponse({
    description: 'More than 5 requests in a minute',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.passwordReset.requestReset(dto.email);
  }

  @Post('reset-password')
  @HttpCode(200)
  @Throttle(AUTH_RATE_LIMIT)
  @ApiOperation({
    summary: 'Set a new password using a reset link',
    description:
      'Takes the token from the reset link and the new password (8 to 72 ' +
      'characters). No sign-in is needed. Afterwards the user signs in with ' +
      'POST /auth/login.',
  })
  @ApiOkResponse({
    description: 'The password was changed',
    schema: { example: { message: 'Password reset successfully' } },
  })
  @ApiBadRequestResponse({
    description:
      'The token is invalid, expired or already used, or the new password is not valid',
  })
  @ApiTooManyRequestsResponse({
    description: 'More than 5 requests in a minute',
  })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.passwordReset.resetPassword(dto.token, dto.new_password);
  }

  @Patch('change-password')
  @Throttle(AUTH_RATE_LIMIT)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(
      userId,
      dto.current_password,
      dto.new_password,
    );
  }
}
