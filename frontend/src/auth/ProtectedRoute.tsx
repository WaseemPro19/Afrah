// حماية صفحات الإدارة والتحقق من تسجيل الدخول وصلاحيات المستخدم
// الحماية الأساسية للصلاحيات موجودة في الخادم
import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import LoadingSpinner from "../components/LoadingSpinner";

export default function ProtectedRoute({
  children,
  adminOnly = false,

}: {
  children: ReactNode;
  adminOnly?: boolean;
})
 {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner variant="page" />;
  if (!user || user.role === "CUSTOMER" || (adminOnly && user.role !== "ADMIN"))
    return <Navigate to="/admin/login" replace />;
  return <>{children}</>;
}
