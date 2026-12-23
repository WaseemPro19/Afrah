// تعريف أنواع بيانات الواجهة البرمجية مثل الأدوار والحجوزات والإعدادات
export type Role = "ADMIN" | "HALL_MANAGER" | "CUSTOMER";
export type ApiPayMethod = "TRANSFER" | "CASH" | "UNSET";

export interface ApiBooking {
  id: number;
  status: "PENDING" | "CONFIRMED" | "COMPLETED" | "REJECTED" | "CANCELLED";
  date: string;
  daysLeft: number;
  name: string;
  phone: string;
  event: string;
  payMethod: ApiPayMethod;
  notes: string | null;
  basePrice: number;
  extraFees: number;
  discount: number;
  total: number;
  depositDue: number;
  deposit: number;
  remaining: number;
  paymentStatus: "UNPAID" | "PARTIAL" | "PAID";
  createdAt: string;
}
export interface ApiSettings {
  hallName: string;
  phone: string | null;
  whatsappPhone: string | null;
  address: string | null;
  notes: string | null;
  latitude: number | null;
  longitude: number | null;
  basePrice: number;
  depositAmount: number;
}
