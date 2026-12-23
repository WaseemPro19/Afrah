// الحُرّاس (Guards): JwtAuthGuard يتأكد من تسجيل الدخول، وRolesGuard يتأكد أن دور المستخدم مسموح (حسب @Roles).
// فحص الصلاحيات الحقيقي يتم هنا في الـ Backend وليس في الواجهة فقط.
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ROLES_KEY, type AuthUser } from './roles.js';
import type { RoleName } from '../generated/prisma/enums.js';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<RoleName[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required?.length) return true;
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user || !required.includes(user.role)) throw new ForbiddenException('ليس لديك صلاحية لهذه العملية');
    return true;
  }
}
