// EventTypesModule — أنواع المناسبات (زفاف، خطوبة...): قائمة عامة للعميل، وإضافة/تعديل/حذف للأدمن.
// الـ Controller والـ DTO داخل نفس الملف.
import { Body, ConflictException, Controller, Delete, Get, Module, Param, ParseIntPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles } from '../common/roles.js';
import { PrismaService } from '../prisma/prisma.service.js';

export class EventTypeDto {
  @IsString() @MinLength(1) name!: string;
  @IsOptional() @IsBoolean() active?: boolean;
}

@ApiTags('event-types') @Controller()
export class EventTypesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('public/event-types') pub() { return this.prisma.eventType.findMany({ where: { active: true }, orderBy: { id: 'asc' } }); }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER') @Get('event-types')
  list() { return this.prisma.eventType.findMany({ orderBy: { id: 'asc' } }); }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @Post('event-types')
  async create(@Body() dto: EventTypeDto) {
    if (await this.prisma.eventType.findUnique({ where: { name: dto.name } })) throw new ConflictException('النوع موجود');
    return this.prisma.eventType.create({ data: dto });
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @Patch('event-types/:id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: EventTypeDto) { return this.prisma.eventType.update({ where: { id }, data: dto }); }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @Delete('event-types/:id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    if (await this.prisma.booking.count({ where: { eventTypeId: id } })) throw new ConflictException('النوع مستخدم في حجوزات؛ عطّله بدل الحذف');
    await this.prisma.eventType.delete({ where: { id } });
    return { ok: true };
  }
}

@Module({ controllers: [EventTypesController] })
export class EventTypesModule {}
