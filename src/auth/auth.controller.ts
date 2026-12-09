import { ApiBearerAuth } from '@nestjs/swagger';
import { Controller, Post, Body, Patch } from '@nestjs/common';

import { Throttle } from '@nestjs/throttler';
import { AUTH_RATE_LIMIT } from '../common/rate-limits.js';
import { AuthService } from './auth.service.js';
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // REGISTER
  @Post('register')
  @Throttle(AUTH_RATE_LIMIT)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // LOGIN
  @Post('login')
  @Throttle(AUTH_RATE_LIMIT)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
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
