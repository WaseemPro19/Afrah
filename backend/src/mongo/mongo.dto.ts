// UpdatePreferencesDto — التحقق من مدخلات تحديث تفضيلات المستخدم (الثيم، اللغة، الإشعارات).
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';

export class UpdatePreferencesDto {
  @ApiPropertyOptional({ enum: ['ar', 'en'] }) @IsOptional() @IsIn(['ar', 'en']) language?: 'ar' | 'en';
  @ApiPropertyOptional({ enum: ['light', 'dark'] }) @IsOptional() @IsIn(['light', 'dark']) theme?: 'light' | 'dark';
  @ApiPropertyOptional() @IsOptional() @IsBoolean() inAppNotifications?: boolean;
}
