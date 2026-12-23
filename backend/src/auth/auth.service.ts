// AuthService — منطق تسجيل الدخول والتسجيل.
// يفحص كلمة المرور بـ bcrypt ويصدر توكن JWT. التسجيل ينشئ مستخدماً بدور CUSTOMER مع بيانات العميل.
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LoginDto, RegisterDto } from './auth.dto.js';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  private async issue(u: { id: number; email: string; fullName: string; role: { name: string } }) {
    const token = await this.jwt.signAsync({ sub: u.id, email: u.email, role: u.role.name });
    return { token, user: { id: u.id, email: u.email, fullName: u.fullName, role: u.role.name } };
  }

  async login(dto: LoginDto) {
    const u = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() }, include: { role: true } });
    // نقارن مع هاش وهمي إذا المستخدم غير موجود، حتى لا يُعرف من زمن الرد إن كان الإيميل مسجّلاً
    const ok = await bcrypt.compare(dto.password, u?.passwordHash ?? '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali');
    if (!u || !ok) throw new UnauthorizedException('البريد أو كلمة المرور غير صحيحة');
    return this.issue(u);
  }

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('البريد مستخدم مسبقاً');
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: 'CUSTOMER' } });
    const u = await this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName,
        passwordHash: await bcrypt.hash(dto.password, 12),
        roleId: role.id,
        customer: { create: { fullName: dto.fullName, phone: dto.phone } },
      },
      include: { role: true },
    });
    return this.issue(u);
  }

  me(id: number) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
      select: { id: true, email: true, fullName: true, role: { select: { name: true } }, customer: true },
    });
  }
}
