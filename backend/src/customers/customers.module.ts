// CustomersModule — إدارة العملاء: عرض مع بحث وترقيم، إضافة، تعديل، وحذف (للأدمن فقط).
// الـ Controller والـ DTOs داخل نفس الملف.
import { Body, ConflictException, Controller, Delete, Get, Module, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles } from '../common/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';

export class CustomerDto {
  @IsString() @MinLength(2) fullName!: string;
  @Matches(/^[0-9+\-\s]{7,20}$/, { message: 'رقم الهاتف غير صالح' }) phone!: string;
}
export class CustomerUpdateDto {
  @IsOptional() @IsString() @MinLength(2) fullName?: string;
  @IsOptional() @Matches(/^[0-9+\-\s]{7,20}$/) phone?: string;
}

@ApiTags('customers') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER') @Controller('customers')
export class CustomersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get() async list(@Query('search') search?: string, @Query('page') page = '1', @Query('pageSize') pageSize = '20') {
    const where = search ? { OR: [{ fullName: { contains: search, mode: 'insensitive' as const } }, { phone: { contains: search } }] } : {};
    const take = Math.min(Math.max(+pageSize || 20, 1), 100);
    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({ where, orderBy: { id: 'desc' }, skip: (Math.max(+page, 1) - 1) * take, take, include: { _count: { select: { bookings: true } } } }),
      this.prisma.customer.count({ where }),
    ]);
    return { items, total, page: +page, pageSize: take };
  }
  @Post() create(@Body() dto: CustomerDto) { return this.prisma.customer.create({ data: dto }); }
  @Patch(':id') update(@Param('id', ParseIntPipe) id: number, @Body() dto: CustomerUpdateDto) { return this.prisma.customer.update({ where: { id }, data: dto }); }

  @Roles('ADMIN') @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    if (await this.prisma.booking.count({ where: { customerId: id } })) throw new ConflictException('للعميل حجوزات ولا يمكن حذفه');
    await this.prisma.customer.delete({ where: { id } });
    return { ok: true };
  }
}

@Module({ controllers: [CustomersController] })
export class CustomersModule {}
