// اختبار RolesGuard: من يُسمح له ومن يُمنع حسب الدور (عميل، مدير قاعة، أدمن، بدون تسجيل).
import { describe, it, expect } from 'vitest';
import { Reflector } from '@nestjs/core';
import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { RolesGuard } from './guards.js';
import { ROLES_KEY } from './roles.js';

function ctx(role: string | undefined, required: string[] | undefined): ExecutionContext {
  const handler = () => undefined;
  if (required) Reflect.defineMetadata(ROLES_KEY, required, handler);
  return {
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user: role ? { id: 1, email: 'a', role } : undefined }) }),
  } as unknown as ExecutionContext;
}
const guard = new RolesGuard(new Reflector());

describe('RolesGuard (RBAC)', () => {
  it('allows when no roles required', () => expect(guard.canActivate(ctx('CUSTOMER', undefined))).toBe(true));
  it('allows a listed role', () => expect(guard.canActivate(ctx('HALL_MANAGER', ['ADMIN', 'HALL_MANAGER']))).toBe(true));
  it('blocks customer from admin endpoints', () => expect(() => guard.canActivate(ctx('CUSTOMER', ['ADMIN', 'HALL_MANAGER']))).toThrow(ForbiddenException));
  it('blocks manager from admin-only endpoints', () => expect(() => guard.canActivate(ctx('HALL_MANAGER', ['ADMIN']))).toThrow(ForbiddenException));
  it('blocks anonymous', () => expect(() => guard.canActivate(ctx(undefined, ['ADMIN']))).toThrow(ForbiddenException));
});
