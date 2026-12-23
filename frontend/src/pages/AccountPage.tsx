// صفحة حساب العميل لتسجيل الدخول أو إنشاء حساب وعرض حجوزاته وحالة كل حجز والدفعات
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, errMsg } from "../api/client";
import type { ApiBooking } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { usePrefs } from "../prefs/PrefsContext";
import ThemeToggle from "../components/ThemeToggle";
import BusyLabel from "../components/BusyLabel";
import LoadError from "../components/LoadError";
import LoadingSpinner from "../components/LoadingSpinner";
import "../styles/AdminLogin.css";
import "../styles/AdminDashboard.css";
import "../styles/Extras.css";

const STATUS_CLS: Record<string, string> = {
  PENDING: "amber",
  CONFIRMED: "blue",
  COMPLETED: "green",
  REJECTED: "red",
  CANCELLED: "red",
};
const PAY_CLS: Record<string, string> = {
  PAID: "green",
  PARTIAL: "amber",
  UNPAID: "red",
};
type FullBooking = ApiBooking & {
  payments: { id: number; amount: number; method: string; paidAt: string }[];
};

function AuthForms() {
  const { login, register } = useAuth();
  const { t } = usePrefs();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({
    email: "",
    password: "",
    fullName: "",
    phone: "",
  });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      if (mode === "register") await register(f);
      else await login(f.email, f.password);
    } catch (x) {
      setErr(errMsg(x));
    } finally {
      setBusy(false);
    }
  }
  const field = (k: keyof typeof f, label: string, type = "text") => (
    <div className="field-group">
      <label className="field-label">{label}</label>
      <div className="field-wrap">
        <input
          className="field-input"
          style={{ padding: "11px 12px" }}
          type={type}
          dir={k === "fullName" ? undefined : "ltr"}
          value={f[k]}
          onChange={(e) => setF({ ...f, [k]: e.target.value })}
          required
        />
      </div>
    </div>
  );
  return (
    <div className="login-root">
      <div className="login-card">
        <h1 className="login-title">{t("accountTitle")}</h1>
        <form className="login-form" onSubmit={(e) => void submit(e)}>
          {mode === "register" && (
            <>
              {field("fullName", t("fullName"))}
              {field("phone", t("phone"), "tel")}
            </>
          )}
          {field("email", t("email"), "email")}
          {field("password", t("password"), "password")}
          {err && <div className="error-box">{err}</div>}
          <button className="login-btn" type="submit" disabled={busy}>
            <BusyLabel busy={busy}>
              {mode === "login" ? t("login") : t("register")}
            </BusyLabel>
          </button>
          <button
            type="button"
            className="ad-btn-ghost"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setErr("");
            }}
          >
            {mode === "login" ? t("noAccount") : t("haveAccount")}
          </button>
          <Link
            to="/"
            style={{
              textAlign: "center",
              fontSize: 13,
              color: "var(--dk-tx-185fa5, #185FA5)",
            }}
          >
            {t("newBooking")}
          </Link>
        </form>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const { user, loading, logout } = useAuth();
  const { t } = usePrefs();
  const navigate = useNavigate();
  const q = useQuery({
    queryKey: ["my-bookings"],
    queryFn: async () => (await api.get<FullBooking[]>("/my/bookings")).data,
    enabled: user?.role === "CUSTOMER",
  });

  if (loading) return <LoadingSpinner variant="page" />;
  if (!user) return <AuthForms />;

  return (
    <div className="ex-page">
      <div className="ex-inner">
        <div className="ex-header">
          <div>
            <div className="ex-title">{t("accountTitle")}</div>
            <div style={{ fontSize: 13, color: "#888" }}>
              {user.fullName} · {t(user.role)}
            </div>
          </div>
          <div className="ex-actions">
            <ThemeToggle />
            <button className="ad-btn-primary" onClick={() => navigate("/")}>
              {t("newBooking")}
            </button>
            {user.role !== "CUSTOMER" && (
              <button
                className="ad-btn-ghost"
                onClick={() => navigate("/admin")}
              >
                {t("goAdmin")}
              </button>
            )}
            <button className="ad-btn-ghost" onClick={logout}>
              {t("logout")}
            </button>
          </div>
        </div>

        {user.role === "CUSTOMER" && (
          <div className="ex-card">
            <h3>{t("myBookings")}</h3>
            {q.isLoading ? (
              <LoadingSpinner />
            ) : q.isError ? (
              <LoadError error={q.error} onRetry={() => void q.refetch()} />
            ) : !q.data?.length ? (
              <p>{t("noBookings")}</p>
            ) : (
              q.data.map((b) => {
                const pct = b.total
                  ? Math.min(100, Math.round((b.deposit / b.total) * 100))
                  : 0;
                return (
                  <div className="ex-bk" key={b.id}>
                    <div className="ex-bk-head">
                      <span>
                        {b.date} — {b.event}
                      </span>
                      <span className={`ex-badge ${STATUS_CLS[b.status]}`}>
                        {t(b.status)}
                      </span>
                    </div>
                    <div className="ex-bk-grid">
                      <div>
                        <span>{t("total")}</span>
                        {b.total.toLocaleString()} ₪
                      </div>
                      <div>
                        <span>{t("paid")}</span>
                        {b.deposit.toLocaleString()} ₪
                      </div>
                      <div>
                        <span>{t("remaining")}</span>
                        {b.remaining.toLocaleString()} ₪
                      </div>
                      <div>
                        <span>{t("status")}</span>
                        <span
                          className={`ex-badge ${PAY_CLS[b.paymentStatus]}`}
                          style={{ color: "inherit", fontSize: 12 }}
                        >
                          {t(b.paymentStatus)}
                        </span>
                      </div>
                    </div>
                    <div className={`ex-bar${pct === 100 ? " full" : ""}`}>
                      <div style={{ width: `${pct}%` }} />
                    </div>
                    <div
                      style={{ fontSize: 12, color: "#888", marginBottom: 4 }}
                    >
                      {t("payments")}
                    </div>
                    {b.payments.length === 0 ? (
                      <div style={{ fontSize: 13 }}>{t("noPayments")}</div>
                    ) : (
                      <table className="ex-table">
                        <thead>
                          <tr>
                            <th>{t("date")}</th>
                            <th>{t("amount")}</th>
                            <th>{t("method")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {b.payments.map((p) => (
                            <tr key={p.id}>
                              <td>{new Date(p.paidAt).toLocaleDateString()}</td>
                              <td>{p.amount.toLocaleString()} ₪</td>
                              <td>{t(p.method)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
}
