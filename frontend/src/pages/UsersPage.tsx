
// صفحة إدارة المستخدمين للأدمن لعرض المستخدمين وإضافتهم وتعديل بياناتهم وحذفهم وتحديد صلاحياتهم
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, errMsg } from "../api/client";
import LoadError from "../components/LoadError";
import LoadingSpinner from "../components/LoadingSpinner";
import type { Role } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { usePrefs } from "../prefs/PrefsContext";
import "../styles/AdminDashboard.css";
import "../styles/Extras.css";

interface UserRow {
  id: number;
  email: string;
  fullName: string;
  createdAt: string;
  role: { name: Role };
}
interface Form {
  id?: number;
  email: string;
  fullName: string;
  password: string;
  role: Role;
}
const EMPTY: Form = {
  email: "",
  fullName: "",
  password: "",
  role: "HALL_MANAGER",
};
const ROLES: Role[] = ["ADMIN", "HALL_MANAGER", "CUSTOMER"];

// الصلاحيات كما هي مطبّقة في الـ Guards بالـ backend
const MATRIX: { ar: string; roles: Role[] }[] = [
  { ar: "إدارة المستخدمين والأدوار", roles: ["ADMIN"] },
  { ar: "تعديل الإعدادات والأسعار وأنواع المناسبات", roles: ["ADMIN"] },
  { ar: "حذف الحجوزات والدفعات", roles: ["ADMIN"] },
  {
    ar: "قبول/رفض/تعديل/إنهاء الحجوزات وتسجيل الدفعات",
    roles: ["ADMIN", "HALL_MANAGER"],
  },
  { ar: "إغلاق الأيام وإدارة العملاء", roles: ["ADMIN", "HALL_MANAGER"] },
  { ar: "لوحة التحكم والتقارير والإشعارات", roles: ["ADMIN", "HALL_MANAGER"] },
  {
    ar: "إرسال طلب حجز وتتبع حجوزاتي ودفعاتي",
    roles: ["ADMIN", "HALL_MANAGER", "CUSTOMER"],
  },
];

export default function UsersPage() {
  const { t } = usePrefs();
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["users"],
    queryFn: async () => (await api.get<UserRow[]>("/users")).data,
  });

  const save = useMutation({
    mutationFn: async (f: Form) => {
      const body = {
        email: f.email,
        fullName: f.fullName,
        role: f.role,
        ...(f.password ? { password: f.password } : {}),
      };
      if (f.id) await api.patch(`/users/${f.id}`, body);
      else await api.post("/users", { ...body, password: f.password });
    },
    onSuccess: async () => {
      setForm(null);
      setError("");
      await qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["users"] }),
    onError: (e) => alert(errMsg(e)),
  });

  return (
    <div className="ex-page">
      <div className="ex-inner">
        <div className="ex-header">
          <div className="ex-title">{t("usersTitle")}</div>
          <div className="ex-actions">
            <button
              className="ad-btn-primary"
              onClick={() => {
                setForm(EMPTY);
                setError("");
              }}
            >
              {t("addUser")}
            </button>
            <button className="ad-btn-ghost" onClick={() => navigate("/admin")}>
              {t("back")}
            </button>
          </div>
        </div>

        <div className="ex-card ex-table-wrap">
          {list.isLoading ? (
            <LoadingSpinner />
          ) : list.isError ? (
            <LoadError error={list.error} onRetry={() => void list.refetch()} />
          ) : (
            <table className="ex-table">
              <thead>
                <tr>
                  <th>{t("fullName")}</th>
                  <th>{t("email")}</th>
                  <th>{t("role")}</th>
                  <th>{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {list.data?.map((u) => (
                  <tr key={u.id}>
                    <td>{u.fullName}</td>
                    <td dir="ltr" style={{ textAlign: "start" }}>
                      {u.email}
                    </td>
                    <td>
                      <span
                        className={`ex-badge ${u.role.name === "ADMIN" ? "red" : u.role.name === "HALL_MANAGER" ? "blue" : ""}`}
                      >
                        {t(u.role.name)}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button
                        className="ad-btn-ghost"
                        onClick={() => {
                          setForm({
                            id: u.id,
                            email: u.email,
                            fullName: u.fullName,
                            password: "",
                            role: u.role.name,
                          });
                          setError("");
                        }}
                      >
                        {t("edit")}
                      </button>{" "}
                      {u.id !== me?.id && (
                        <button
                          className="ad-btn-ghost"
                          style={{ color: "var(--dk-tx-a32d2d, #A32D2D)" }}
                          onClick={() => {
                            if (window.confirm(t("confirmDelete")))
                              del.mutate(u.id);
                          }}
                        >
                          {t("delete")}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="ex-card ex-table-wrap">
          <h3>{t("rolesMatrix")}</h3>
          <table className="ex-table">
            <thead>
              <tr>
                <th>{t("permission")}</th>
                {ROLES.map((r) => (
                  <th key={r}>{t(r)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MATRIX.map((m) => (
                <tr key={m.ar}>
                  <td>{m.ar}</td>
                  {ROLES.map((r) => (
                    <td key={r}>{m.roles.includes(r) ? "✅" : "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {form && (
          <div className="ad-overlay" onClick={() => setForm(null)}>
            <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
              <div className="ad-modal-header">
                <span>{form.id ? t("editUser") : t("addUser")}</span>
                <button
                  className="ad-modal-close"
                  onClick={() => setForm(null)}
                >
                  ×
                </button>
              </div>
              {error && <div className="ex-err">{error}</div>}
              <div className="ex-field">
                <label className="ex-label">{t("fullName")}</label>
                <input
                  className="ex-input"
                  value={form.fullName}
                  onChange={(e) =>
                    setForm({ ...form, fullName: e.target.value })
                  }
                />
              </div>
              <div className="ex-field">
                <label className="ex-label">{t("email")}</label>
                <input
                  className="ex-input"
                  type="email"
                  dir="ltr"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="ex-field">
                <label className="ex-label">
                  {form.id ? t("passwordKeep") : t("password")}
                </label>
                <input
                  className="ex-input"
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </div>
              <div className="ex-field">
                <label className="ex-label">{t("role")}</label>
                <select
                  className="ex-select"
                  value={form.role}
                  onChange={(e) =>
                    setForm({ ...form, role: e.target.value as Role })
                  }
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(r)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ad-modal-actions">
                <button
                  className="ad-modal-save"
                  disabled={save.isPending}
                  onClick={() => save.mutate(form)}
                >
                  {t("save")}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
