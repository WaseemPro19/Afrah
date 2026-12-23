// إدارة الوضع الفاتح والداكن بشكل مستقل لواجهة العميل ولوحة الإدارة وحفظ إعدادات كل واجهة
// تطبيق الوضع المحفوظ قبل ظهور الصفحة لمنع وميض الألوان عند التحميل
export type Theme = "light" | "dark";
export type ThemeScope = "admin" | "site";

export const SITE_THEME_LS = "afrah_theme_site";

export const scopeOf = (pathname: string): ThemeScope =>
  pathname.startsWith("/admin") ? "admin" : "site";

export function readSiteTheme(): Theme {
  try {
    return localStorage.getItem(SITE_THEME_LS) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function writeSiteTheme(theme: Theme): void {
  try {
    localStorage.setItem(SITE_THEME_LS, theme);
  } catch {
    /* التخزين غير متاح: يبقى الاختيار للجلسة فقط */
  }
}

// انتقال سلس للألوان لفترة قصيرة عند التبديل فقط، حتى لا تتحرك الألوان عند تحميل الصفحة
export function flashThemeTransition(ms = 350): void {
  const root = document.documentElement;
  root.classList.add("theme-anim");
  window.setTimeout(() => root.classList.remove("theme-anim"), ms);
}
