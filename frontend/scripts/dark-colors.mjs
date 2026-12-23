// دوال تحويل ألوان الوضع الفاتح إلى ألوان داكنة متناسقة (هاد عشان تحافظ على الدرجة اللونية وتقلب الإضاءة).
// gen-dark.mjs يستخدمها 
export function parseColor(v) {
  v = v.trim().toLowerCase();
  if (v === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (v === "black") return { r: 0, g: 0, b: 0, a: 1 };
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
  }
  m = v.match(
    /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/,
  );
  if (m)
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  return null;
}
export function toHsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min,
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return { h: h * 60, s, l };
}
export function fromHsl({ h, s, l }) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  const to = (x) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(f(0))}${to(f(8))}${to(f(4))}`;
}
/** role: bg | tx | bd */
export function darkColor(value, role) {
  const c = parseColor(value);
  if (!c) return null;
  const { h, s, l } = toHsl(c);
  let L,
    S = s;
  if (role === "bg") {
    if (c.a < 1 && l < 0.25) return value; // طبقات سوداء شفافة تبقى كما هي
    L =
      l >= 0.99
        ? 0.14
        : l >= 0.955
          ? 0.1
          : Math.min(0.62, 0.07 + (0.955 - l) * 0.9 + 0.03);
    S = s * 0.75;
  } else if (role === "bd") {
    L = 0.08 + (1 - l) * 0.5 + 0.06;
    S = s * 0.6;
  } else {
    L = Math.min(0.96, 0.1 + (1 - l) * 0.86);
    S = s * 0.9;
  }
  const hex = fromHsl({ h, s: S, l: L });
  return c.a < 1
    ? `${hex}${Math.round(c.a * 255)
        .toString(16)
        .padStart(2, "0")}`
    : hex;
}
export const hexKey = (v) => {
  const c = parseColor(v);
  return c
    ? [c.r, c.g, c.b].map((x) => x.toString(16).padStart(2, "0")).join("")
    : null;
};
