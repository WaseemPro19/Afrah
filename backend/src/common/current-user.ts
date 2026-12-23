// @CurrentUser — decorator يرجع المستخدم المسجّل (من التوكن) داخل الـ Controller.
import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from './roles.js';

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);
