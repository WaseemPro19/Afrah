// SettingsService — قراءة وتحديث إعدادات القاعة (صف واحد في قاعدة البيانات).
import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { num } from '../common/util.js';
import type { UpdateSettingsDto } from './settings.dto.js';

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get() {
    const s = await this.prisma.hallSetting.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    return { ...s, basePrice: num(s.basePrice), depositAmount: num(s.depositAmount) };
  }

  async update(dto: UpdateSettingsDto) {
    const cur = await this.get();
    // الإحداثيات تُحفظ معاً أو تُمسح معاً، فنقطة ناقصة لا فائدة منها
    const lat = dto.latitude === undefined ? cur.latitude : dto.latitude;
    const lng = dto.longitude === undefined ? cur.longitude : dto.longitude;
    if ((lat === null) !== (lng === null)) throw new BadRequestException('أدخل خط العرض وخط الطول معاً أو اتركهما فارغين');
    const s = await this.prisma.hallSetting.update({ where: { id: 1 }, data: dto });
    return { ...s, basePrice: num(s.basePrice), depositAmount: num(s.depositAmount) };
  }
}
