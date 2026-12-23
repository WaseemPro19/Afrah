// إدارة تفضيلات المستخدم زي الوضع الفاتح والداكن واتجاه الصفحة وحفظها محلياً وفي قاعدة بيانات مونغو بعد تسجيل الدخول
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { translate } from "./i18n";
import {
  flashThemeTransition,
  readSiteTheme,
  scopeOf,
  writeSiteTheme,
  type Theme,
  type ThemeScope,
} from "./theme";

export interface Prefs {
  theme: Theme;
}
const DEFAULTS: Prefs = { theme: "light" };
const LS = "afrah_prefs";

interface Ctx {
  prefs: Prefs;
  save: (p: Partial<Prefs>) => Promise<void>;
  t: (key: string) => string;
  // المظهر المطبّق في الصفحة الحالية (واجهة العميل لها مظهر مستقل عن لوحة الإدارة)
  theme: Theme;
  themeScope: ThemeScope;
  toggleTheme: () => void;
}
const PrefsCtx = createContext<Ctx | null>(null);

// الواجهة عربية فقط: الخادم ما زال يقبل حقل language، فنرسل 'ar' دائماً ونتجاهل أي قيمة قديمة
const LANGUAGE = "ar";

function readLocal(): Prefs {
  try {
    const { theme } = JSON.parse(
      localStorage.getItem(LS) ?? "{}",
    ) as Partial<Prefs>;
    return theme === "dark" || theme === "light" ? { theme } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(readLocal);
  const { pathname } = useLocation();
  const themeScope = scopeOf(pathname);
  const [siteTheme, setSiteTheme] = useState<Theme>(readSiteTheme);
  const theme: Theme = themeScope === "admin" ? prefs.theme : siteTheme;

  // نفرض العربية واتجاه RTL ونطبّق المظهر
  useEffect(() => {
    document.documentElement.lang = LANGUAGE;
    document.documentElement.dir = "rtl";
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // عند تسجيل الدخول نعتمد التفضيلات المحفوظة في MongoDB
  useEffect(() => {
    if (!user) return;
    api
      .get<Prefs>("/preferences")
      .then(({ data }) => {
        const merged: Prefs = {
          theme: data.theme === "dark" ? "dark" : "light",
        };
        setPrefs(merged);
        try {
          localStorage.setItem(LS, JSON.stringify(merged));
        } catch {
          /* ignore */
        }
      })
      .catch(() => {
        /* Mongo غير متاح: نبقى على التفضيلات المحلية */
      });
  }, [user]);

  const save = useCallback(
    async (p: Partial<Prefs>) => {
      const next = { ...prefs, ...p };
      setPrefs(next);
      try {
        localStorage.setItem(LS, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      let failure: unknown = null;
      if (user) {
        try {
          await api.put("/preferences", { ...next, language: LANGUAGE });
        } catch (e) {
          failure = e;
        }
      }
      if (failure) throw failure;
    },
    [prefs, user, themeScope],
  );

  const toggleTheme = useCallback(() => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    flashThemeTransition();
    if (themeScope === "admin")
      void save({ theme: next }).catch(() => {
        /* محفوظ محلياً حتى لو تعذّر MongoDB */
      });
    else {
      setSiteTheme(next);
      writeSiteTheme(next);
    }
  }, [theme, themeScope, save]);

  const value = useMemo<Ctx>(
    () => ({ prefs, save, t: translate, theme, themeScope, toggleTheme }),
    [prefs, save, theme, themeScope, toggleTheme],
  );
  return <PrefsCtx.Provider value={value}>{children}</PrefsCtx.Provider>;
}

export function usePrefs(): Ctx {
  const c = useContext(PrefsCtx);
  if (!c) throw new Error("usePrefs must be used inside PrefsProvider");
  return c;
}
