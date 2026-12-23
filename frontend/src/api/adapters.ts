// تحويل بيانات الايبي ايي لتناسب الصفحات القديمة (الحجوزات والإعدادات) دون تغيير تصميمها
import type { ApiBooking, ApiPayMethod, ApiSettings } from "./types";

const PAY_TO_LABEL: Record<ApiPayMethod, string> = {
  TRANSFER: "تحويل",
  CASH: "كاش",
  UNSET: "معلق",
};
export const labelToPay = (l?: string): ApiPayMethod =>
  l === "كاش" ? "CASH" : l === "تحويل" || l === "بنكي" ? "TRANSFER" : "UNSET";

export interface Booking {
  id: number;
  name: string;
  phone: string;
  event: string;
  notes: string;
  payMethod: string;
  date: string;
  total: number;
  deposit: number;
  remaining: number;
  depositDue: number;
  status: string;
  createdAt: string;
}

export const toBooking = (b: ApiBooking): Booking => ({
  id: b.id,
  name: b.name,
  phone: b.phone,
  event: b.event,
  notes: b.notes ?? "",
  payMethod: PAY_TO_LABEL[b.payMethod],
  date: b.date,
  total: b.total,
  deposit: b.deposit,
  remaining: b.remaining,
  depositDue: b.depositDue,
  status: b.status.toLowerCase(),
  createdAt: b.createdAt,
});

export interface Settings {
  venueName: string;
  phone: string;
  whatsappPhone: string;
  address: string;
  notes: string;
  totalPrice: number;
  depositAmount: number;
  // إحداثيات القاعة كنص في النموذج (الفارغ = غير محددة)
  latitude: string;
  longitude: string;
}
export const DEFAULT_SETTINGS: Settings = {
  venueName: "",
  phone: "",
  whatsappPhone: "",
  address: "",
  notes: "",
  totalPrice: 2500,
  depositAmount: 500,
  latitude: "",
  longitude: "",
};

export const toSettings = (s: ApiSettings): Settings => ({
  venueName: s.hallName,
  phone: s.phone ?? "",
  whatsappPhone: s.whatsappPhone ?? "",
  address: s.address ?? "",
  notes: s.notes ?? "",
  totalPrice: s.basePrice,
  depositAmount: s.depositAmount,
  latitude: s.latitude == null ? "" : String(s.latitude),
  longitude: s.longitude == null ? "" : String(s.longitude),
});
const coord = (v: string | undefined) =>
  v === undefined
    ? undefined
    : v.trim() === ""
      ? null
      : Number(v.trim().replace(",", "."));
export const fromSettings = (s: Partial<Settings>) => ({
  hallName: s.venueName,
  phone: s.phone,
  whatsappPhone: s.whatsappPhone,
  address: s.address,
  notes: s.notes,
  basePrice: s.totalPrice === undefined ? undefined : Number(s.totalPrice),
  depositAmount:
    s.depositAmount === undefined ? undefined : Number(s.depositAmount),
  latitude: coord(s.latitude),
  longitude: coord(s.longitude),
});
