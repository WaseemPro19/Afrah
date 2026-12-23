// إدارة تسجيل الدخول وإنشاء الحساب وتسجيل الخروج وبيانات المستخدم الحالي
// استعادة جلسة المستخدم عند فتح الموقع 
import {
  createContext,

  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, tokenStore } from "../api/client";
import type { Role } from "../api/types";

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  role: Role;
}
interface Ctx {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (b: {
    email: string;
    
    password: string;
    fullName: string;
    phone: string;
  }) => Promise<AuthUser>;
  logout: () => void;
}
const AuthCtx = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(Boolean(tokenStore.get()));

  useEffect(() => {
    if (!tokenStore.get()) return;
    api
      .get<{
        id: number;
        email: string;
        fullName: string;
        role: { name: Role };
      }>("/auth/me")
      .then(({ data }) =>
        setUser({
          id: data.id,
          email: data.email,
          fullName: data.fullName,
          role: data.role.name,
        }),
      )
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ token: string; user: AuthUser }>(
      "/auth/login",
      { email, password },
    );
    tokenStore.set(data.token);
    setUser(data.user);
    return data.user;
  }, []);
  const register = useCallback(
    async (b: {
      email: string;
      password: string;
      fullName: string;
      phone: string;
    }) => {
      const { data } = await api.post<{ token: string; user: AuthUser }>(
        "/auth/register",
        b,
      );
      tokenStore.set(data.token);
      setUser(data.user);
      return data.user;
    },
    [],
  );
  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}
