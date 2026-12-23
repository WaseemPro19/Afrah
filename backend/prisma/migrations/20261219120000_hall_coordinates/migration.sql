-- إضافة إحداثيات القاعة (خط العرض والطول) لتوقعات الطقس (Open-Meteo). اختيارية: بدونها لا تظهر التوقعات.
ALTER TABLE "HallSetting" ADD COLUMN "latitude" DOUBLE PRECISION, ADD COLUMN "longitude" DOUBLE PRECISION;
