// DTOs الحجوزات: التحقق من بيانات طلب الحجز والتعديل وفلاتر القائمة والدفعات والعمليات الجماعية.
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PHONE = /^[0-9+\-\s]{7,20}$/;

class BookingBaseDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @ApiProperty() @Matches(PHONE, { message: 'رقم الهاتف غير صالح' }) phone!: string;
  @ApiProperty() @IsString() @MinLength(1) event!: string;
  @ApiProperty() @Matches(DAY, { message: 'صيغة التاريخ YYYY-MM-DD' }) date!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

export class PublicBookingDto extends BookingBaseDto {
  @ApiProperty({ enum: ['TRANSFER', 'CASH'] }) @IsIn(['TRANSFER', 'CASH']) payMethod!: 'TRANSFER' | 'CASH';
}

export class AdminCreateBookingDto extends BookingBaseDto {
  @ApiProperty({ enum: ['TRANSFER', 'CASH', 'UNSET'] }) @IsIn(['TRANSFER', 'CASH', 'UNSET']) payMethod!: 'TRANSFER' | 'CASH' | 'UNSET';
  @ApiPropertyOptional({ description: 'تجاوز السعر الأساسي لهذا الحجز (يدوي)' }) @IsOptional() @IsNumber() @Min(0) basePrice?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) extraFees?: number;
  @ApiPropertyOptional() @IsOptional() @IsNumber() @Min(0) discount?: number;
  @ApiPropertyOptional({ description: 'دفعة أولى (عربون) تُسجَّل مع الحجز' }) @IsOptional() @IsNumber() @Min(0) initialPayment?: number;
}

export class UpdateBookingDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @Matches(PHONE) phone?: string;
  @IsOptional() @IsString() event?: string;
  @IsOptional() @Matches(DAY) date?: string;
  @IsOptional() @IsIn(['TRANSFER', 'CASH', 'UNSET']) payMethod?: 'TRANSFER' | 'CASH' | 'UNSET';
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsNumber() @Min(0) basePrice?: number;
  @IsOptional() @IsNumber() @Min(0) extraFees?: number;
  @IsOptional() @IsNumber() @Min(0) discount?: number;
}

export class ListBookingsQuery {
  @IsOptional() @IsIn(['PENDING', 'CONFIRMED', 'COMPLETED', 'REJECTED', 'CANCELLED']) status?: string;
  @IsOptional() @IsString() search?: string;
  @IsOptional() @Matches(DAY) from?: string;
  @IsOptional() @Matches(DAY) to?: string;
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
  @ApiProperty() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsInt({ each: true }) ids!: number[];
  @ApiProperty({ enum: ['accept', 'reject', 'complete'] }) @IsIn(['accept', 'reject', 'complete']) action!: 'accept' | 'reject' | 'complete';
}

export class PaymentDto {
  @ApiProperty() @IsNumber() @Min(0.01) amount!: number;
  @ApiProperty({ enum: ['TRANSFER', 'CASH'] }) @IsIn(['TRANSFER', 'CASH']) method!: 'TRANSFER' | 'CASH';
}

export class PayRestDto {
  @ApiProperty({ enum: ['TRANSFER', 'CASH'] }) @IsIn(['TRANSFER', 'CASH']) method!: 'TRANSFER' | 'CASH';
}
