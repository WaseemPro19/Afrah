// التحقق من البيانات المدخلة عند تسجيل الدخول وإنشاء حساب جديد قبل إرسالها للمعالجة
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(1) password!: string;
}

export class RegisterDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(8) password!: string;
  @ApiProperty() @IsString() @MinLength(2) fullName!: string;
  @ApiProperty()
  @Matches(/^[0-9+\-\s]{7,20}$/, { message: 'رقم الهاتف غير صالح' })
  phone!: string;
}
