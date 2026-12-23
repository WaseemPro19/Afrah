// بننظف رقم الهاتف وبنجهزه لرابط واتساب
// وبنتأكد إن الرقم صالح قبل فتح المحادثة
// بنحذف الرموز والمسافات وبنخلي الرقم بصيغة دولية وبدون علامة + أو 00

// إذا الرقم مش صالح بنرجع قيمة فارغة
export function waDigits(phone: string | null | undefined): string {
  let d = (phone ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  return d.length >= 8 ? d : "";
}

// رابط محادثة واتساب، ويرجع '' إذا الرقم غير مضبوط في الإعدادات
export function waLink(
  phone: string | null | undefined,
  text?: string,
): string {

  const d = waDigits(phone);
  if (!d) return "";
  return `https://wa.me/${d}${text ? 
    `?text=${encodeURIComponent(text)}` : ""}`;
}
