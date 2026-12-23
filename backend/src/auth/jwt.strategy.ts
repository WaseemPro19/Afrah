// JwtStrategy  يتحقق من التوكن في كل طلب محمي ويجلب المستخدم ودوره من قاعدة البيانات
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUser } from '../common/roles.js';
import type { RoleName } from '../generated/prisma/enums.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService, private readonly prisma: PrismaService) {
    super({ jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(), secretOrKey: config.getOrThrow<string>('JWT_SECRET') });
  }
  // الدور يُقرأ من قاعدة البيانات وليس من التوكن، فتغيير الدور أو حذف المستخدم يسري فوراً
  async validate(p: { sub: number }): Promise<AuthUser> {
    const u = await this.prisma.user.findUnique({ where: { id: p.sub }, include: { role: true } });
    if (!u) throw new UnauthorizedException();
    return { id: u.id, email: u.email, role: u.role.name as RoleName };
  }
}
