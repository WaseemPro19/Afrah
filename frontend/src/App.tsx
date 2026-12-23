// App — جذر الواجهة: يضبط React Query والمصادقة والتفضيلات، ويعرّف مسارات الصفحات (Routes) للعميل والإدارة.
// صفحات الإدارة محمية بـ ProtectedRoute.
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./auth/AuthContext";
import ProtectedRoute from "./auth/ProtectedRoute";
import { PrefsProvider } from "./prefs/PrefsContext";
import UsersPage from "./pages/UsersPage";
import ManagePage from "./pages/ManagePage";
import AccountPage from "./pages/AccountPage";
import { useRealtime } from "./hooks/useRealtime";
import DocumentTitle from "./components/DocumentTitle";
import WhatsAppFab from "./components/WhatsAppFab";
import ClientBooking from "./pages/ClientBooking";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import ReportsDashboard from "./pages/ReportsDashboard";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: true },
  },
});

function Realtime() {
  useRealtime();
  return null;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <PrefsProvider>
            <Realtime />
            <DocumentTitle />
            <Routes>
              <Route path="/" element={<ClientBooking />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute>
                    <ReportsDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/manage"
                element={
                  <ProtectedRoute>
                    <ManagePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute adminOnly>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route path="/account" element={<AccountPage />} />
              <Route
                path="/login"
                element={<Navigate to="/account" replace />}
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <WhatsAppFab />
          </PrefsProvider>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
