
// إعداد لإرسال التوكن ومعالجة أخطاء الايبايي وحفظ التوكن
import axios from "axios";

const TOKEN_KEY = "afrah_token";
export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (t: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, t);
    } catch {
      /* بنتجاهله  */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
       /* بنتجاهله  */
    }
  },
};

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "/api",
});

api.interceptors.request.use((cfg) => {
  const t = tokenStore.get();
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
// عرض رسالة الخادم بالعربية أو رسالة بديلة إذا كانت بلغة أخرى.
function arabicOnly(m: string): string {
  return /[\u0600-\u06FF]/.test(m) ? m : "البيانات المُدخلة غير صالحة";
}

// يحوّل خطأ الـ الايبياي إلى رسالة عربية للعرض(api)
export function errMsg(e: unknown): string {
  if (axios.isAxiosError(e)) {
    if (e.response?.status === 429)
      return "محاولات كثيرة، انتظر دقيقة ثم أعد المحاولة";
    const m = e.response?.data?.message;
    if (Array.isArray(m))
      return [...new Set(m.map((x) => arabicOnly(String(x))))].join("، ");
    if (typeof m === "string") return arabicOnly(m);
    if (!e.response) return "تعذّر الاتصال بالخادم";
  }
  // خطأ عادي رسالته عربية (مثل فحص المبالغ قبل الإرسال) نعرضه كما هو
  if (e instanceof Error && /[\u0600-\u06FF]/.test(e.message)) return e.message;
  return "حدث خطأ غير متوقع";
}
