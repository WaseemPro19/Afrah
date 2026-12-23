// دوال التعامل مع الحجوزات لجلب القوائم وإضافة الحجوزات وتعديلها وحذفها وإكمالها
// ووبتشمل مل إحصائيات لوحة التحكم والأيام غير المتاحة للعميل وأنواع المناسبات والتقرير الشهري
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "../api/client";
import { tr } from "../prefs/i18n";
import type { ApiBooking, ApiSettings } from "../api/types";
import {
  DEFAULT_SETTINGS,
  fromSettings,
  labelToPay,
  toBooking,
  toSettings,
  type Booking,
  type Settings,
} from "../api/adapters";

type Page<T> = { items: T[]; total: number };
const listBy = (status: string) => async () =>
  (
    await api.get<Page<ApiBooking>>("/bookings", {
      params: { status, pageSize: 1000, sort: "eventDate", order: "asc" },
    })
  ).data.items.map(toBooking);

export interface BookingForm {
  id?: number;
  name: string;
  phone: string;
  event: string;
  date: string;
  notes?: string;
  payMethod?: string;
  total?: number | string;
  deposit?: number | string;
}

// فحص المبالغ قبل الإرسال للخادم، حتى لا يُحفظ جزء من التعديل ثم يفشل الباقي
function checkAmounts(total: number, deposit: number) {
  if (!Number.isFinite(total) || total < 0)
    throw new Error(tr("المبلغ الكلي غير صالح"));
  if (!Number.isFinite(deposit) || deposit < 0)
    throw new Error(tr("مبلغ العربون غير صالح"));
  if (deposit > total)
    throw new Error(tr("العربون المدفوع أكبر من المبلغ الكلي"));
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useBookingActions() {
  const inv = useInvalidate();

  async function addBooking(f: BookingForm) {
    const total = Number(f.total ?? 0);
    const deposit = Number(f.deposit ?? 0);
    checkAmounts(total, deposit);
    await api.post("/bookings", {
      name: f.name,
      phone: f.phone,
      event: f.event,
      date: f.date,
      notes: f.notes || undefined,
      payMethod: labelToPay(f.payMethod),
      basePrice: total,
      initialPayment: deposit > 0 ? deposit : undefined,
    });
    await inv();
  }

  async function updateBooking(id: number, f: BookingForm) {
    const total = Number(f.total ?? 0);
    const deposit = Number(f.deposit ?? 0);
    checkAmounts(total, deposit);
    const cur = (await api.get<ApiBooking>(`/bookings/${id}`)).data;
    const diff = Math.round((deposit - cur.deposit) * 100) / 100;
    // نرفض تخفيض المدفوع قبل أي تعديل، حتى لا يُحفظ التعديل ثم يظهر الخطأ
    if (diff < 0) throw new Error(tr("لا يمكن تخفيض المبلغ المدفوع من هنا"));
    await api.patch(`/bookings/${id}`, {
      name: f.name,
      phone: f.phone,
      event: f.event,
      date: f.date,
      notes: f.notes ?? "",
      payMethod: labelToPay(f.payMethod),
      basePrice: total - cur.extraFees + cur.discount,
    });
    if (diff > 0)
      await api.post(`/bookings/${id}/payments`, {
        amount: diff,
        method: labelToPay(f.payMethod) === "CASH" ? "CASH" : "TRANSFER",
      });
    await inv();
  }

  const deleteBooking = async (id: number) => {
    await api.delete(`/bookings/${id}`);
    await inv();
  };
  const completeBooking = async (id: number) => {
    await api.post(`/bookings/${id}/complete`);
    await inv();
  };

  return { addBooking, updateBooking, deleteBooking, completeBooking };
}

// الحجوزات المؤكدة كاملة مع العمليات للصفحات التي تحتاج القائمة كلها
export function useBookings() {
  const q = useQuery({
    queryKey: ["bookings", "CONFIRMED"],
    queryFn: listBy("CONFIRMED"),
  });
  return {
    bookings: q.data ?? [],
    loading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
    ...useBookingActions(),
  };
}

export interface DashboardData {
  asOf: string;
  year: number;
  counts: {
    total: number;
    active: number;
    pending: number;
    completed: number;
    rejected: number;
    cancelled: number;
  };
  active: {
    count: number;
    revenue: number;
    collected: number;
    remaining: number;
    urgent: number;
    partial: number;
    paid: number;
  };
  money: {
    revenue: number;
    collected: number;
    remaining: number;
    totalPayments: number;
  };
  urgent: {
    id: number;
    name: string;
    date: string;
    daysLeft: number;
    remaining: number;
  }[];
  monthly: {
    month: number;
    bookings: number;
    revenue: number;
    collected: number;
  }[];
}
// إحصائيات لوحة التحكم بيحسبها الخادم وبيجيبها من مسار الإحصائيات
export function useDashboard() {
  const q = useQuery({
    queryKey: ["dashboard"],
    queryFn: async () => (await api.get<DashboardData>("/dashboard")).data,
  });
  return {
    data: q.data,
    loading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
  };
}

// صفحة من الحجوزات مع ترقيم وبحث وفلترة من الـ API
export function useBookingsPage(p: {
  status: string;
  filter?: string;
  search?: string;
  page: number;
  pageSize?: number;
}) {
  const pageSize = p.pageSize ?? 10;
  const q = useQuery({
    queryKey: [
      "bookings",
      "page",
      p.status,
      p.filter,
      p.search,
      p.page,
      pageSize,
    ],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const r = (
        await api.get<Page<ApiBooking>>("/bookings", {
          params: {
            status: p.status,
            filter: p.filter && p.filter !== "all" ? p.filter : undefined,
            search: p.search || undefined,
            page: p.page,
            pageSize,
            sort: "eventDate",
            order: "asc",
          },
        })
      ).data;
      return { rows: r.items.map(toBooking), total: r.total, pageSize };
    },
  });
  return {
    rows: q.data?.rows ?? [],
    total: q.data?.total ?? 0,
    pageSize,
    loading: q.isLoading,
    fetching: q.isFetching,
    error: q.error,
    refetch: q.refetch,
  };
}

export function useCompletedBookings() {
  const q = useQuery({
    queryKey: ["bookings", "COMPLETED"],
    queryFn: listBy("COMPLETED"),
  });
  return { completed: q.data ?? [], loading: q.isLoading };
}

export function usePendingRequests() {
  const inv = useInvalidate();
  const q = useQuery({
    queryKey: ["bookings", "PENDING"],
    queryFn: listBy("PENDING"),
  });
  const acceptRequest = async (id: number) => {
    await api.post(`/bookings/${id}/accept`);
    await inv();
  };
  const rejectRequest = async (id: number) => {
    await api.post(`/bookings/${id}/reject`);
    await inv();
  };
  return {
    requests: q.data ?? [],
    loading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
    acceptRequest,
    rejectRequest,
  };
}

// الأيام غير المتاحة للعميل (المحجوزة والمغلقة) بدون تسجيل دخول
export function useBookedDates() {
  const q = useQuery({
    queryKey: ["public", "booked-dates"],
    queryFn: async () =>
      (
        await api.get<{
          bookedDates: string[];
          holidays: { date: string; name: string; nameEn?: string }[];
          holidaysAvailable: boolean;
        }>("/public/booked-dates")
      ).data,
  });
  const holidays = (q.data?.holidays ?? []).map((h) => ({
    date: h.date,
    name: h.name,
  }));
  return {
    bookedDates: q.data?.bookedDates ?? [],
    holidays,
    holidaysAvailable: q.data?.holidaysAvailable ?? false,
    loading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
  };
}

// أنواع المناسبات المفعّلة (بنديرها من صفحة الإدارة)
export function useEventTypes(fallback: string[]) {
  const q = useQuery({
    queryKey: ["public", "event-types"],
    queryFn: async () =>
      (
        await api.get<{ id: number; name: string }[]>("/public/event-types")
      ).data.map((e) => e.name),
  });
  return q.data && q.data.length ? q.data : fallback;
}

export function useSettings() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["public", "settings"],
    queryFn: async () =>
      toSettings((await api.get<ApiSettings>("/public/settings")).data),
  });
  const m = useMutation({
    mutationFn: async (s: Partial<Settings>) => {
      await api.put("/settings", fromSettings(s));
    },
    onSuccess: () => qc.invalidateQueries(),
  });
  return {
    settings: q.data ?? DEFAULT_SETTINGS,
    loading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
    saveSettings: (s: Partial<Settings>) => m.mutateAsync(s),
  };
}

export interface MonthlyReport {
  year: number;
  hall: string;
  customers: number;
  months: {
    month: number;
    rows: {
      id: number;
      customer: string;
      phone: string;
      event: string;
      date: string;
      total: number;
      paid: number;
      remaining: number;
      paymentStatus: string;
    }[];
    summary: {
      bookings: number;
      customers: number;
      total: number;
      collected: number;
      remaining: number;
    };
  }[];
  annual: {
    bookings: number;
    total: number;
    collected: number;
    remaining: number;
  };
}
// التقرير الشهري والسنوات المتاحة
export function useMonthlyReport(year: number, search: string) {
  const rep = useQuery({
    queryKey: ["report", year, search],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await api.get<MonthlyReport>("/reports/monthly", {
          params: { year, search: search || undefined },
        })
      ).data,
  });
  const yrs = useQuery({
    queryKey: ["report-years"],
    queryFn: async () => (await api.get<number[]>("/reports/years")).data,
  });
  const rows: Booking[] = (rep.data?.months ?? []).flatMap((m) =>
    m.rows.map((r) => ({
      id: r.id,
      name: r.customer,
      phone: r.phone,
      event: r.event,
      notes: "",
      payMethod: "",
      date: r.date,
      total: r.total,
      deposit: r.paid,
      remaining: r.remaining,
      depositDue: 0,
      status: "",
      createdAt: "",
    })),
  );
  return {
    rows,
    years: yrs.data ?? [],
    loading: rep.isLoading,
    error: rep.error,
    refetch: rep.refetch,
    report: rep.data,
  };
}

export type { Booking, Settings };
