// DTOs المستخدمين: التحقق من مدخلات إضافة وتعديل مستخدم.
// رسائل الخطأ بالعربي، والإيميل بنشيل عنه المسافات ونحوله لحروف صغيرة.
import { ApiProperty, PartialType } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

const clean = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim() : value;
const cleanEmail = ({ value }: { value: unknown }) =>
  typeof value === "string" ? value.trim().toLowerCase() : value;

export class CreateUserDto {
  @ApiProperty()
  @Transform(cleanEmail)
  @IsEmail({}, { message: "البريد الإلكتروني غير صالح" })
  email!: string;
  @ApiProperty()
  @IsString({ message: "كلمة المرور مطلوبة" })
  @MinLength(8, { message: "كلمة المرور يجب ألا تقل عن 8 أحرف" })
  @MaxLength(72, { message: "كلمة المرور يجب ألا تزيد عن 72 حرفاً" })
  password!: string;
  @ApiProperty()
  @Transform(clean)
  @IsString({ message: "الاسم الكامل مطلوب" })
  @MinLength(2, { message: "الاسم الكامل يجب ألا يقل عن حرفين" })
  @MaxLength(100, { message: "الاسم الكامل طويل جداً" })
  fullName!: string;
  @ApiProperty({ enum: ["ADMIN", "HALL_MANAGER", "CUSTOMER"] })
  @IsIn(["ADMIN", "HALL_MANAGER", "CUSTOMER"], { message: "الدور غير صالح" })
  role!: "ADMIN" | "HALL_MANAGER" | "CUSTOMER";
}
export class UpdateUserDto extends PartialType(CreateUserDto) {
  @IsOptional()
  @IsString({ message: "كلمة المرور غير صالحة" })
  @MinLength(8, { message: "كلمة المرور يجب ألا تقل عن 8 أحرف" })
  @MaxLength(72, { message: "كلمة المرور يجب ألا تزيد عن 72 حرفاً" })
  override password?: string;
}
