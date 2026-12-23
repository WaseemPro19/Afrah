// UsersService — منطق إدارة المستخدمين.
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateUserDto, UpdateUserDto } from './users.dto.js';

const select = { id: true, email: true, fullName: true, createdAt: true, role: { select: { name: true } } } as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertNotLastAdmin(userId: number) {
    const u = await this.prisma.user.findUnique({ where: { id: userId }, include: { role: true } });
    if (u?.role.name === 'ADMIN' && (await this.prisma.user.count({ where: { role: { name: 'ADMIN' } } })) <= 1) {
      throw new BadRequestException('لا يمكن تغيير أو حذف آخر مدير للنظام');
    }
  }
  list() { return this.prisma.user.findMany({ select, orderBy: { id: 'asc' } }); }

  async create(dto: CreateUserDto) {
    const email = dto.email.toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException('البريد مستخدم مسبقاً');
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: dto.role } });
    return this.prisma.user.create({ data: { email, fullName: dto.fullName, roleId: role.id, passwordHash: await bcrypt.hash(dto.password, 12) }, select });
  }

  async update(id: number, dto: UpdateUserDto) {
    if (!(await this.prisma.user.findUnique({ where: { id } }))) throw new NotFoundException();
    if (dto.role && dto.role !== 'ADMIN') await this.assertNotLastAdmin(id);
    const role = dto.role ? await this.prisma.role.findUniqueOrThrow({ where: { name: dto.role } }) : null;
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.email && { email: dto.email.toLowerCase() }),
        ...(dto.fullName && { fullName: dto.fullName }),
        ...(role && { roleId: role.id }),
        ...(dto.password && { passwordHash: await bcrypt.hash(dto.password, 12) }),
      },
      select,
    });
  }

  async remove(id: number, actingId: number) {
    if (id === actingId) throw new BadRequestException('لا يمكنك حذف حسابك');
    await this.assertNotLastAdmin(id);
    await this.prisma.user.delete({ where: { id } });
    return { ok: true };
  }
}
