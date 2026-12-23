// التحقق من البيانات المدخلة عند تسجيل الدخول وإنشاء حساب جديد قبل إرسالها للمعالجة
// رسائل الخطأ بالعربي عشان تظهر للمستخدم كما هي، والإيميل بنشيل عنه المسافات ونحوله لحروف صغيرة
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

const clean = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const cleanEmail = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class LoginDto {
  @ApiProperty()
  @Transform(cleanEmail)
  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  email!: string;

  @ApiProperty()
  @IsString({ message: 'كلمة المرور مطلوبة' })
  @MinLength(1, { message: 'كلمة المرور مطلوبة' })
  @MaxLength(72, { message: 'كلمة المرور طويلة جداً' })
  password!: string;
}

export class RegisterDto {
  @ApiProperty()
  @Transform(cleanEmail)
  @IsEmail({}, { message: 'البريد الإلكتروني غير صالح' })
  email!: string;

  // bcrypt يقرأ أول 72 بايت فقط، فنحدد الحد الأعلى حتى لا يُقصّ جزء من كلمة المرور بصمت
  @ApiProperty()
  @IsString({ message: 'كلمة المرور مطلوبة' })
  @MinLength(8, { message: 'كلمة المرور يجب ألا تقل عن 8 أحرف' })
  @MaxLength(72, { message: 'كلمة المرور يجب ألا تزيد عن 72 حرفاً' })
  password!: string;

  @ApiProperty()
  @Transform(clean)
  @IsString({ message: 'الاسم الكامل مطلوب' })
  @MinLength(2, { message: 'الاسم الكامل يجب ألا يقل عن حرفين' })
  @MaxLength(100, { message: 'الاسم الكامل طويل جداً' })
  fullName!: string;

  @ApiProperty()
  @Transform(clean)
  @Matches(/^[0-9+\-\s]{7,20}$/, { message: 'رقم الهاتف غير صالح' })
  phone!: string;
}
