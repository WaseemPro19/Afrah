// SettingsController — إعدادات القاعة: قراءة عامة للعميل (/public/settings)، وقراءة للإدارة، والتعديل للأدمن فقط.
import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles } from '../common/roles.js';
import { SettingsService } from './settings.service.js';
import { UpdateSettingsDto } from './settings.dto.js';

@ApiTags('settings') @Controller()
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('public/settings') async publicSettings() {
    const s = await this.settings.get();
    return { hallName: s.hallName, phone: s.phone, whatsappPhone: s.whatsappPhone, address: s.address, notes: s.notes, basePrice: s.basePrice, depositAmount: s.depositAmount };
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN') @Put('settings')
  async update(@Body() dto: UpdateSettingsDto) {
    return this.settings.update(dto);
  }

  @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Roles('ADMIN', 'HALL_MANAGER') @Get('settings')
  get() { return this.settings.get(); }
}
