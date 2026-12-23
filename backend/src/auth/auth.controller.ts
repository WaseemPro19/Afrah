// AuthController — مسارات /auth: تسجيل الدخول (login) وإنشاء حساب عميل (register) وبيانات المستخدم الحالي (me).
// على الدخول والتسجيل حد طلبات لمنع تخمين كلمات المرور.
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import { LoginDto, RegisterDto } from './auth.dto.js';
import { JwtAuthGuard } from '../common/guards.js';
import { CurrentUser } from '../common/current-user.js';
import type { AuthUser } from '../common/roles.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Throttle({ default: { ttl: 60_000, limit: 10 } }) @Post('login') login(
    @Body() dto: LoginDto,
  ) {
    return this.auth.login(dto);
  }
  @Throttle({ default: { ttl: 60_000, limit: 5 } }) @Post('register') register(
    @Body() dto: RegisterDto,
  ) {
    return this.auth.register(dto);
  }
  @ApiBearerAuth() @UseGuards(JwtAuthGuard) @Get('me') me(
    @CurrentUser() u: AuthUser,
  ) {
    return this.auth.me(u.id);
  }
}
