// DTOs المستخدمين: التحقق من مدخلات إضافة وتعديل مستخدم.
import { ApiProperty, PartialType } from "@nestjs/swagger";
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
} from "class-validator";

export class CreateUserDto {
  @ApiProperty() @IsEmail() email!: string;
  @ApiProperty() @IsString() @MinLength(8) password!: string;
  @ApiProperty() @IsString() @MinLength(2) fullName!: string;
  @ApiProperty({ enum: ["ADMIN", "HALL_MANAGER", "CUSTOMER"] })
  @IsIn(["ADMIN", "HALL_MANAGER", "CUSTOMER"])
  role!: "ADMIN" | "HALL_MANAGER" | "CUSTOMER";
}
export class UpdateUserDto extends PartialType(CreateUserDto) {
  @IsOptional() @IsString() @MinLength(8) override password?: string;
}
