// MongoController — مسارات تعتمد على MongoDB: تفضيلات المستخدم، والإشعارات (عرض وتعليم كمقروء).
import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard } from '../common/guards.js';
import { Roles, type AuthUser } from '../common/roles.js';
import { CurrentUser } from '../common/current-user.js';
import { NotificationsService } from './notifications.service.js';
import { PreferencesService } from './preferences.service.js';
import { UpdatePreferencesDto } from './mongo.dto.js';

@ApiTags('mongo') @ApiBearerAuth() @UseGuards(JwtAuthGuard, RolesGuard) @Controller()
export class MongoController {
  constructor(private readonly notes: NotificationsService, private readonly prefs: PreferencesService) {}

  @Get('preferences') getPrefs(@CurrentUser() u: AuthUser) { return this.prefs.get(u.id); }
  @Put('preferences') setPrefs(@CurrentUser() u: AuthUser, @Body() dto: UpdatePreferencesDto) { return this.prefs.update(u.id, dto); }

  @Roles('ADMIN', 'HALL_MANAGER') @Get('notifications') async notifications() {
    return { items: await this.notes.list(), unread: await this.notes.unreadCount() };
  }
  @Roles('ADMIN', 'HALL_MANAGER') @Post('notifications/read-all') readAll() { return this.notes.markAllRead(); }
  @Roles('ADMIN', 'HALL_MANAGER') @Post('notifications/:id/read') read(@Param('id') id: string) { return this.notes.markRead(id); }

}
