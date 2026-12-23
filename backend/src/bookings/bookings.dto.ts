// DTOs الحجوزات: التحقق من بيانات طلب الحجز والتعديل وفلاتر القائمة والدفعات والعمليات الجماعية.
// رسائل الخطأ بالعربي، والمبالغ بحد أعلى ومنزلتين عشريتين كحد أقصى (نفس حدود عمود Decimal(10,2) في القاعدة).
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^[0-9+\-\s]{7,20}$/;
const MAX_MONEY = 99_999_999;

const M = {
  name: 'الاسم يجب أن يكون بين حرفين و100 حرف',
  phone: 'رقم الهاتف غير صالح',
  event: 'نوع المناسبة مطلوب',
  date: 'صيغة التاريخ YYYY-MM-DD',
  notes: 'الملاحظات طويلة جداً (الحد الأقصى 1000 حرف)',
  pay: 'طريقة الدفع غير صالحة',
  money: 'المبلغ يجب أن يكون رقماً صحيحاً موجباً بمنزلتين عشريتين كحد أقصى',
  moneyMax: 'المبلغ كبير جداً',
};
const moneyOpts = { maxDecimalPlaces: 2 };

class BookingBaseDto {
  @ApiProperty() @IsString({ message: M.name }) @MinLength(2, { message: M.name }) @MaxLength(100, { message: M.name }) name!: string;
  @ApiProperty() @Matches(PHONE, { message: M.phone }) phone!: string;
  @ApiProperty() @IsString({ message: M.event }) @MinLength(1, { message: M.event }) event!: string;
  @ApiProperty() @Matches(DAY, { message: M.date }) date!: string;
  @ApiPropertyOptional() @IsOptional() @IsString({ message: M.notes }) @MaxLength(1000, { message: M.notes }) notes?: string;
}

export class PublicBookingDto extends BookingBaseDto {
  @ApiProperty({ enum: ['TRANSFER', 'CASH'] }) @IsIn(['TRANSFER', 'CASH'], { message: M.pay }) payMethod!: 'TRANSFER' | 'CASH';
}

export class AdminCreateBookingDto extends BookingBaseDto {
  @ApiProperty({ enum: ['TRANSFER', 'CASH', 'UNSET'] }) @IsIn(['TRANSFER', 'CASH', 'UNSET'], { message: M.pay }) payMethod!: 'TRANSFER' | 'CASH' | 'UNSET';
  @ApiPropertyOptional({ description: 'تجاوز السعر الأساسي لهذا الحجز (يدوي)' }) @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) basePrice?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) extraFees?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) discount?: number;
  @ApiPropertyOptional({ description: 'دفعة أولى (عربون) تُسجَّل مع الحجز' }) @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) initialPayment?: number;
}

export class UpdateBookingDto {
  @IsOptional() @IsString({ message: M.name }) @MinLength(2, { message: M.name }) @MaxLength(100, { message: M.name }) name?: string;
  @IsOptional() @Matches(PHONE, { message: M.phone }) phone?: string;
  @IsOptional() @IsString({ message: M.event }) @MinLength(1, { message: M.event }) event?: string;
  @IsOptional() @Matches(DAY, { message: M.date }) date?: string;
  @IsOptional() @IsIn(['TRANSFER', 'CASH', 'UNSET'], { message: M.pay }) payMethod?: 'TRANSFER' | 'CASH' | 'UNSET';
  @IsOptional() @IsString({ message: M.notes }) @MaxLength(1000, { message: M.notes }) notes?: string;
  @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) basePrice?: number;
  @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) extraFees?: number;
  @IsOptional() @IsNumber(moneyOpts, { message: M.money }) @Min(0, { message: M.money }) @Max(MAX_MONEY, { message: M.moneyMax }) discount?: number;
}

export class ListBookingsQuery {
  @IsOptional() @IsIn(['PENDING', 'CONFIRMED', 'COMPLETED', 'REJECTED', 'CANCELLED']) status?: string;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @Matches(DAY, { message: M.date }) from?: string;
  @IsOptional() @Matches(DAY, { message: M.date }) to?: string;
  @IsOptional() @Type(() => Number) @IsInt() eventTypeId?: number;
  @IsOptional() @IsIn(['UNPAID', 'PARTIAL', 'PAID']) paymentStatus?: string;
  // فلتر لوحة التحكم: urgent = عاجل (≤ 7 أيام ولم يكتمل الدفع)، partial = دفع جزئي، paid = مكتمل الدفع
  @IsOptional() @IsIn(['urgent', 'partial', 'paid']) filter?: 'urgent' | 'partial' | 'paid';
  @IsOptional() @IsIn(['eventDate', 'createdAt', 'totalPrice']) sort?: 'eventDate' | 'createdAt' | 'totalPrice';
  @IsOptional() @IsIn(['asc', 'desc']) order?: 'asc' | 'desc';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) pageSize?: number;
}

export class BulkActionDto {
  @ApiProperty() @IsArray() @ArrayMinSize(1, { message: 'اختر حجزاً واحداً على الأقل' }) @ArrayMaxSize(100, { message: 'الحد الأقصى 100 حجز في العملية الواحدة' }) @IsInt({ each: true }) ids!: number[];
  @ApiProperty({ enum: ['accept', 'reject', 'complete'] }) @IsIn(['accept', 'reject', 'complete'], { message: 'العملية غير صالحة' }) action!: 'accept' | 'reject' | 'complete';
}

export class PaymentDto {
  @ApiProperty() @IsNumber(moneyOpts, { message: M.money }) @Min(0.01, { message: 'المبلغ يجب أن يكون أكبر من صفر' }) @Max(MAX_MONEY, { message: M.moneyMax }) amount!: number;
  @ApiProperty({ enum: ['TRANSFER', 'CASH'] }) @IsIn(['TRANSFER', 'CASH'], { message: M.pay }) method!: 'TRANSFER' | 'CASH';
}

export class PayRestDto {
  @ApiProperty({ enum: ['TRANSFER', 'CASH'] }) @IsIn(['TRANSFER', 'CASH'], { message: M.pay }) method!: 'TRANSFER' | 'CASH';
}
