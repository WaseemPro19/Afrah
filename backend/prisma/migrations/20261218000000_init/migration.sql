-- المايغريشن الأول: إنشاء الأنواع والجداول الأساسية في PostgreSQL.
CREATE TYPE "RoleName" AS ENUM ('ADMIN', 'HALL_MANAGER', 'CUSTOMER');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'REJECTED', 'CANCELLED');
CREATE TYPE "PayMethod" AS ENUM ('TRANSFER', 'CASH');

CREATE TABLE "Role" ("id" SERIAL PRIMARY KEY, "name" "RoleName" NOT NULL);
CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

CREATE TABLE "User" (
  "id" SERIAL PRIMARY KEY, "email" TEXT NOT NULL, "passwordHash" TEXT NOT NULL,
  "fullName" TEXT NOT NULL, "roleId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE "Customer" (
  "id" SERIAL PRIMARY KEY, "fullName" TEXT NOT NULL, "phone" TEXT NOT NULL, "userId" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Customer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "Customer_userId_key" ON "Customer"("userId");
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

CREATE TABLE "EventType" ("id" SERIAL PRIMARY KEY, "name" TEXT NOT NULL, "active" BOOLEAN NOT NULL DEFAULT true);
CREATE UNIQUE INDEX "EventType_name_key" ON "EventType"("name");

CREATE TABLE "Booking" (
  "id" SERIAL PRIMARY KEY, "customerId" INTEGER NOT NULL, "eventTypeId" INTEGER NOT NULL,
  "eventDate" DATE NOT NULL, "status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
  "payMethod" "PayMethod" NOT NULL, "notes" TEXT,
  "basePrice" DECIMAL(10,2) NOT NULL, "extraFees" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "discount" DECIMAL(10,2) NOT NULL DEFAULT 0, "totalPrice" DECIMAL(10,2) NOT NULL,
  "depositDue" DECIMAL(10,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Booking_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Booking_eventTypeId_fkey" FOREIGN KEY ("eventTypeId") REFERENCES "EventType"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "Booking_amounts_chk" CHECK ("basePrice" >= 0 AND "extraFees" >= 0 AND "discount" >= 0 AND "totalPrice" >= 0 AND "depositDue" >= 0 AND "depositDue" <= "totalPrice")
);
CREATE INDEX "Booking_eventDate_idx" ON "Booking"("eventDate");
CREATE INDEX "Booking_status_idx" ON "Booking"("status");
-- يمنع حجزين مؤكدين لنفس اليوم (حماية من التزامن)
CREATE UNIQUE INDEX "Booking_one_confirmed_per_date" ON "Booking"("eventDate") WHERE "status" = 'CONFIRMED';

CREATE TABLE "Payment" (
  "id" SERIAL PRIMARY KEY, "bookingId" INTEGER NOT NULL, "amount" DECIMAL(10,2) NOT NULL,
  "method" "PayMethod" NOT NULL, "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Payment_amount_chk" CHECK ("amount" > 0)
);
CREATE INDEX "Payment_bookingId_idx" ON "Payment"("bookingId");

CREATE TABLE "HallSetting" (
  "id" INTEGER PRIMARY KEY DEFAULT 1, "hallName" TEXT NOT NULL DEFAULT 'قاعة الأندلس',
  "phone" TEXT, "whatsappPhone" TEXT, "address" TEXT,
  "basePrice" DECIMAL(10,2) NOT NULL DEFAULT 2500, "depositAmount" DECIMAL(10,2) NOT NULL DEFAULT 500, "notes" TEXT
);

CREATE TABLE "AvailabilityDate" (
  "date" DATE PRIMARY KEY, "blocked" BOOLEAN NOT NULL DEFAULT true,
  "price" DECIMAL(10,2), "reason" TEXT
);
