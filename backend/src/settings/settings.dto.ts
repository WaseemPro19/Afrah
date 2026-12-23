// UpdateSettingsDto — التحقق من مدخلات تعديل إعدادات القاعة (الاسم، الهواتف، العنوان، الإحداثيات...).
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNumber, IsOptional, IsString, Max, MaxLength, MinLength, Min, ValidateIf } from 'class-validator';

export const HALL_NAME_MAX = 80;

// يحذف المسافات من أول الاسم وآخره، ويجعل أي مسافات متتالية داخله مسافة واحدة
export const normalizeName = (v: unknown): unknown => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : v);

// حقل اختياري لكنه لا يقبل null (أعمدة NOT NULL): يتخطى التحقق إذا غاب الحقل فقط، فيُرفض null بخطأ 400 بدل 500
const omittable = () => ValidateIf((_o: unknown, v: unknown) => v !== undefined);

export class UpdateSettingsDto {
  @ApiPropertyOptional({ maxLength: HALL_NAME_MAX, description: 'اسم القاعة الظاهر للعملاء (لا يقبل الفراغ)' })
  @omittable()
  @Transform(({ value }) => normalizeName(value))
  @IsString({ message: 'اسم القاعة غير صالح' })
  @MinLength(1, { message: 'اسم القاعة مطلوب' })
  @MaxLength(HALL_NAME_MAX, { message: `اسم القاعة طويل جداً (الحد الأقصى ${HALL_NAME_MAX} حرفاً)` })
  hallName?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() phone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() whatsappPhone?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() address?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() notes?: string;
  @ApiPropertyOptional({ nullable: true, description: 'خط عرض القاعة (-90..90) لتوقعات الطقس؛ null يمسحه' })
  @IsOptional() @IsNumber({}, { message: 'خط العرض غير صالح' }) @Min(-90, { message: 'خط العرض بين -90 و90' }) @Max(90, { message: 'خط العرض بين -90 و90' })
  latitude?: number | null;
  @ApiPropertyOptional({ nullable: true, description: 'خط طول القاعة (-180..180)؛ null يمسحه' })
  @IsOptional() @IsNumber({}, { message: 'خط الطول غير صالح' }) @Min(-180, { message: 'خط الطول بين -180 و180' }) @Max(180, { message: 'خط الطول بين -180 و180' })
  longitude?: number | null;
  @ApiPropertyOptional() @omittable() @IsNumber() @Min(0) basePrice?: number;
  @ApiPropertyOptional() @omittable() @IsNumber() @Min(0) depositAmount?: number;
}
