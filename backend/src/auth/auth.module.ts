// وحدة المصادقة بتربط تسجيل الدخول وإنشاء الحساب مع خدمة التحقق من المستخدمين ورموز الدخول
// مفتاح رمز الدخول ومدة صلاحيته بنجيبهم من ملف الإعدادات بدل ما نكتبهم داخل الكود
import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtStrategy } from './jwt.strategy.js';

@Global()
@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        secret: c.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: (c.get<string>('JWT_EXPIRES_IN') ?? '1d') as never },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [JwtModule],
})
export class AuthModule {}
