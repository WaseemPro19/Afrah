// لوحة التحكم الرئيسية للإدارة
// بتعرض إحصائيات الحجوزات والتنبيهات العاجلة وبتنظم الحجوزات حسب حالتها
// ومنها بنقدر نضيف الحجوزات ونعدلها ونسجل الدفعات ونغلق الأيام
import { LuCalendarPlus, LuChartColumn, LuLogOut } from "react-icons/lu";
import { tr, dateLocale } from "../prefs/i18n";
import { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../auth/AuthContext";
import AdminTools from "../components/AdminTools";
import AdminMobileNav from "../components/AdminMobileNav";
import BusyLabel from "../components/BusyLabel";
import LoadError from "../components/LoadError";
import LoadingRegion from "../components/LoadingRegion";
import LoadingSpinner from "../components/LoadingSpinner";
import { api, errMsg } from "../api/client";
import type { Booking, Settings } from "../api/adapters";
import type { ApiSettings } from "../api/types";
import {
  useBookingActions,
  useBookingsPage,
  useDashboard,
  usePendingRequests,
  useSettings,
  useEventTypes,
} from "../hooks/useBookings";
import Pagination from "../components/Pagination";
import "../styles/AdminDashboard.css";

// دوال مساعدة
function getStatus(booking: Booking) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysLeft = Math.ceil(
    (new Date(booking.date).getTime() - today.getTime()) / 86400000,
  );
  const remaining = (booking.total || 0) - (booking.deposit || 0);
  if (remaining === 0) return "paid";
  if (daysLeft <= 7) return "urgent";
  return "partial";
}

function daysUntil(d: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((new Date(d).getTime() - today.getTime()) / 86400000);
}

function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString(dateLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function fmtDateLong(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString(dateLocale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function timeAgo(ts?: string | null) {
  if (!ts) return "";
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 60000);
  if (diff < 1) return tr("الآن");
  if (diff < 60) return `${tr("منذ")} ${diff} ${tr("دقيقة")}`;
  const h = Math.floor(diff / 60);
  if (h < 24) return `${tr("منذ")} ${h} ${tr("ساعة")}`;
  return `${tr("منذ")} ${Math.floor(h / 24)} ${tr("يوم")}`;
}

// ثوابت
const STATUS_CFG = {
  urgent: {
    label: tr("عاجل"),
    badgeCls: "ad-badge-urgent",
    dotCls: "ad-badge-dot-urgent",
    rowCls: "ad-row-urgent",
    legendBg: "var(--dk-bg-fcebeb, #FCEBEB)",
    legendDot: "var(--dk-bd-e24b4a, #E24B4A)",
  },
  partial: {
    label: tr("جزئي"),
    badgeCls: "ad-badge-partial",
    dotCls: "ad-badge-dot-partial",
    rowCls: "ad-row-partial",
    legendBg: "var(--dk-bg-faeeda, #FAEEDA)",
    legendDot: "var(--dk-bd-ef9f27, #EF9F27)",
  },
  paid: {
    label: tr("مكتمل الدفع"),
    badgeCls: "ad-badge-paid",
    dotCls: "ad-badge-dot-paid",
    rowCls: "ad-row-paid",
    legendBg: "var(--dk-bg-eaf3de, #EAF3DE)",
    legendDot: "var(--dk-bd-639922, #639922)",
  },
};

const EVENTS = ["زفاف", "خطوبة", "عيد ميلاد", "اجتماع", "أخرى"];
const PAY_METHODS = ["كاش", "تحويل", "معلق"];
const EMPTY_FORM = {
  name: "",
  phone: "",
  date: "",
  event: "زفاف",
  total: 2500,
  deposit: 500,
  payMethod: "كاش",
  notes: "",
};

// نافذة إضافة/تعديل حجز
function BookingModal({
  booking,
  onSave,
  onClose,
  saving,
  defaultTotal,
  defaultDeposit,
}: {
  booking: Booking | null;
  onSave: (f: any) => void;
  onClose: () => void;
  saving: boolean;
  defaultTotal: number;
  defaultDeposit: number;
}) {
  const eventTypes = useEventTypes(EVENTS);
  const [form, setForm] = useState(
    booking || { ...EMPTY_FORM, total: defaultTotal, deposit: defaultDeposit },
  );
  const [completePayment, setCompletePayment] = useState(false);
  const set = (k: string, v: unknown) =>
    setForm((f: any) => ({ ...f, [k]: v }));

  const total = Number(form.total) || 0;
  const paidNow = Number(form.deposit) || 0;
  const remaining = total - paidNow;
  const paidPct =
    total > 0 ? Math.min(100, Math.round((paidNow / total) * 100)) : 0;

  function handleCompletePayment(checked: boolean) {
    setCompletePayment(checked);
    setForm((f) => ({
      ...f,
      deposit: checked ? total : booking ? booking.deposit : defaultDeposit,
    }));
  }

  return (
    <div className="ad-overlay">
      <div className="ad-modal">
        <div className="ad-modal-header">
          <span>{booking ? tr("تعديل الحجز") : tr("إضافة حجز جديد")}</span>
          <button className="ad-modal-close" onClick={onClose}>
            ×
          </button>
        </div>

        {[
          {
            k: "name",
            lbl: tr("الاسم الكامل"),
            type: "text",
            ph: tr("أدخل الاسم"),
          },
          { k: "phone", lbl: tr("رقم الهاتف"), type: "tel", ph: "0599000000" },
          { k: "date", lbl: tr("تاريخ المناسبة"), type: "date", ph: "" },
        ].map((f) => (
          <div key={f.k} className="ad-mfield">
            <label>{f.lbl}</label>
            <input
              className="ad-minput"
              type={f.type}
              value={(form as Record<string, any>)[f.k]}
              onChange={(e) => set(f.k, e.target.value)}
              placeholder={f.ph}
            />
          </div>
        ))}

        <div className="ad-mfield">
          <label>{tr("نوع المناسبة")}</label>
          <select
            className="ad-minput"
            value={form.event}
            onChange={(e) => set("event", e.target.value)}
          >
            {[...new Set([...eventTypes, form.event])].map((v) => (
              <option key={v} value={v}>
                {tr(v)}
              </option>
            ))}
          </select>
        </div>

        <div className="ad-mfield">
          <label>{tr("المبلغ الكلي (₪)")}</label>
          <input
            type="number"
            className="ad-minput"
            value={form.total}
            onChange={(e) => {
              set("total", +e.target.value);
              setCompletePayment(false);
            }}
          />
        </div>

        <div className="ad-mfield">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 5,
            }}
          >
            <label style={{ fontSize: 12, color: "#666", margin: 0 }}>
              {tr("العربون المدفوع (₪)")}
            </label>
            {booking && remaining > 0 && (
              <label className="ad-complete-pay-label">
                <input
                  type="checkbox"
                  className="ad-complete-pay-check"
                  checked={completePayment}
                  onChange={(e) => handleCompletePayment(e.target.checked)}
                />
                {tr("إكمال الدفع —")} {remaining.toLocaleString()} ₪
              </label>
            )}
          </div>
          <input
            type="number"
            className={`ad-minput${completePayment ? " ad-minput-disabled" : ""}`}
            value={form.deposit}
            readOnly={completePayment}
            onChange={(e) => {
              set("deposit", +e.target.value);
              setCompletePayment(false);
            }}
          />
        </div>

        {total > 0 && (
          <div className="ad-pay-progress-wrap">
            <div className="ad-pay-bar">
              <div
                className="ad-pay-bar-fill"
                style={{ width: `${paidPct}%` }}
              />
            </div>
            <span className={`ad-pay-pct${paidPct === 100 ? " done" : ""}`}>
              {paidPct}
              {tr("% مدفوع")}
            </span>
          </div>
        )}

        <div className="ad-mfield">
          <label>{tr("طريقة الدفع")}</label>
          <select
            className="ad-minput"
            value={form.payMethod}
            onChange={(e) => set("payMethod", e.target.value)}
          >
            {PAY_METHODS.map((v) => (
              <option key={v} value={v}>
                {tr(v)}
              </option>
            ))}
          </select>
        </div>

        <div className="ad-mfield">
          <label>{tr("ملاحظات")}</label>
          <textarea
            className="ad-minput"
            style={{ minHeight: 64, resize: "vertical" }}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder={tr("أي ملاحظات...")}
          />
        </div>

        <div className="ad-pay-summary">
          <div className="ad-pay-row">
            <span>{tr("المبلغ الكلي")}</span>
            <span>{total.toLocaleString()} ₪</span>
          </div>
          <div className="ad-pay-row">
            <span>{tr("المدفوع")}</span>
            <span
              style={{ color: "var(--dk-tx-27500a, #27500A)", fontWeight: 600 }}
            >
              {paidNow.toLocaleString()} ₪
            </span>
          </div>
          <div className="ad-pay-divider" />
          <div className="ad-pay-row ad-pay-row-total">
            <span>{tr("المتبقي على العميل")}</span>
            <span
              style={{
                color: Math.max(0, total - paidNow) > 0 ? "#A32D2D" : "#27500A",
              }}
            >
              {Math.max(0, total - paidNow).toLocaleString()} ₪
            </span>
          </div>
          {completePayment && (
            <div className="ad-pay-complete-badge">
              {tr("✓ سيتم تسجيل الدفع الكامل")}
            </div>
          )}
        </div>

        <div className="ad-modal-actions">
          <button
            className="ad-modal-save"
            onClick={() => onSave(form)}
            disabled={saving}
          >
            <BusyLabel busy={saving}>
              {booking ? tr("حفظ التعديلات") : tr("إضافة الحجز")}
            </BusyLabel>
          </button>
          <button className="ad-modal-cancel" onClick={onClose}>
            {tr("إلغاء")}
          </button>
        </div>
      </div>
    </div>
  );
}

// نافذة تفاصيل الطلب المعلق
function RequestDetailModal({
  request,
  onAccept,
  onReject,
  onClose,
  acting,
}: {
  request: Booking;
  onAccept: (id: number) => void;
  onReject: (id: number) => void;
  onClose: () => void;
  acting: string | null;
}) {
  const details = [
    [tr("الاسم"), request.name],
    [tr("الهاتف"), request.phone],
    [tr("المناسبة"), tr(request.event)],
    [tr("طريقة الدفع"), tr(request.payMethod || "—")],
    [tr("وقت الطلب"), timeAgo(request.createdAt)],
  ];

  return (
    <div className="ad-overlay">
      <div className="ad-modal">
        <div className="ad-modal-header">
          <span>{tr("تفاصيل الطلب")}</span>
          <button className="ad-modal-close" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="ad-req-detail-section">
          <div className="ad-req-detail-label">{tr("بيانات العميل")}</div>
          <div className="ad-req-detail-grid">
            {details.map(([k, v]) => (
              <div key={k} className="ad-req-detail-row">
                <span style={{ color: "#888", fontSize: 13 }}>{k}</span>
                <span style={{ fontWeight: 500, fontSize: 13 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="ad-req-date-highlight">
          <div className="ad-req-date-label">{tr("التاريخ المطلوب")}</div>
          <div className="ad-req-date-val">{fmtDateLong(request.date)}</div>
          <div className="ad-req-date-days">
            {(() => {
              const d = daysUntil(request.date);
              return d > 0
                ? `${tr("بعد")} ${d} ${tr("يوم")}`
                : d === 0
                  ? tr("اليوم")
                  : tr("تاريخ مضى");
            })()}
          </div>
        </div>
        <div className="ad-remaining-box" style={{ marginBottom: 16 }}>
          <span>{tr("إجمالي الحجز")}</span>
          <span style={{ color: "#111" }}>
            {(request.total || 0).toLocaleString()} ₪
          </span>
        </div>
        {request.notes && (
          <div className="ad-mfield">
            <label>{tr("ملاحظات العميل")}</label>
            <div className="ad-req-notes">{request.notes}</div>
          </div>
        )}
        <div className="ad-req-detail-actions">
          <button
            className="ad-req-accept-btn"
            onClick={() => onAccept(request.id)}
            disabled={!!acting}
          >
            <BusyLabel busy={acting === "accept"}>
              {tr("قبول الحجز ✓")}
            </BusyLabel>
          </button>
          <button
            className="ad-req-reject-btn"
            onClick={() => onReject(request.id)}
            disabled={!!acting}
          >
            <BusyLabel busy={acting === "reject"}>
              {tr("رفض الطلب ✕")}
            </BusyLabel>
          </button>
        </div>
        <button
          className="ad-modal-cancel"
          style={{ width: "100%", marginTop: 8 }}
          onClick={onClose}
        >
          {tr("إغلاق")}
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  subColor,
}: {
  label: string;
  value: string | number;
  sub?: string;
  subColor?: string;
}) {
  return (
    <div className="ad-stat-card">
      <div className="ad-stat-label">{label}</div>
      <div className="ad-stat-value">{value}</div>
      {sub && (
        <div className="ad-stat-sub" style={{ color: subColor }}>
          {sub}
        </div>
      )}
    </div>
  );
}

// جدول الحجوزات
function BookingsTable({
  rows,
  onEdit,
  onDelete,
  onComplete,
  showComplete = false,
}: {
  rows: Booking[];
  onEdit: (b: Booking) => void;
  onDelete: (id: number) => void;
  onComplete?: (id: number) => void;
  showComplete?: boolean;
}) {
  if (rows.length === 0)
    return (
      <div className="ad-table-wrap">
        <div
          style={{
            textAlign: "center",
            padding: "2.5rem",
            color: "#aaa",
            fontSize: 14,
          }}
        >
          {tr("لا توجد حجوزات")}
        </div>
      </div>
    );

  return (
    <div className="ad-table-wrap">
      <div className="ad-table-scroll">
        <table className="ad-table">
          <thead>
            <tr>
              {[
                tr("العميل"),
                tr("التاريخ"),
                tr("أيام متبقية"),
                tr("المناسبة"),
                tr("الكلي"),
                tr("العربون"),
                tr("المتبقي"),
                tr("الدفع"),
                tr("الحالة"),
                tr("إجراء"),
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => {
              const cfg = STATUS_CFG[getStatus(b)];
              const days = daysUntil(b.date);
              const rem = (b.total || 0) - (b.deposit || 0);
              const daysCls =
                days <= 7 ? "red" : days <= 30 ? "amber" : "green";
              return (
                <tr key={b.id} className={cfg.rowCls}>
                  <td>
                    <div className="ad-cell-name">{b.name}</div>
                    <div className="ad-cell-phone">{b.phone}</div>
                    <div className={`ad-days-mobile ${daysCls}`}>
                      {days > 0
                        ? `${days} ${tr("يوم")}`
                        : days === 0
                          ? tr("اليوم")
                          : tr("انتهى")}
                    </div>
                  </td>
                  <td className="ad-cell-date">{fmtDate(b.date)}</td>
                  <td className={`ad-cell-days ${daysCls}`}>
                    {days > 0 ? days : days === 0 ? tr("اليوم") : tr("انتهى")}
                  </td>
                  <td>{tr(b.event)}</td>
                  <td className="ad-cell-amount">
                    {(b.total || 0).toLocaleString()} ₪
                  </td>
                  <td className="ad-cell-green">
                    {(b.deposit || 0).toLocaleString()} ₪
                  </td>
                  <td className={rem > 0 ? "ad-cell-red" : "ad-cell-green"}>
                    {rem.toLocaleString()} ₪
                  </td>
                  <td style={{ fontSize: 12, color: "#666" }}>
                    {tr(b.payMethod)}
                  </td>
                  <td>
                    <span className={`ad-badge ${cfg.badgeCls}`}>
                      <span className={`ad-badge-dot ${cfg.dotCls}`} />
                      {cfg.label}
                    </span>
                  </td>
                  <td>
                    <div className="ad-row-actions">
                      {onEdit && (
                        <button
                          className="ad-action-edit"
                          onClick={() => onEdit(b)}
                        >
                          {tr("تعديل")}
                        </button>
                      )}
                      {showComplete && onComplete && (
                        <button
                          className="ad-action-complete"
                          onClick={() => onComplete(b.id)}
                        >
                          {tr("إنهاء")}
                        </button>
                      )}
                      {onDelete && (
                        <button
                          className="ad-action-delete"
                          onClick={() => onDelete(b.id)}
                        >
                          {tr("حذف")}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// إغلاق/فتح أيام بشكل جماعي مع تحقق
function BlockDatesCard() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function daysBetween(a: string, b: string) {
    const out: string[] = [];
    for (
      let d = new Date(a + "T00:00:00Z");
      d <= new Date(b + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + 1)
    ) {
      out.push(d.toISOString().slice(0, 10));
    }
    return out;
  }

  async function run(blocked: boolean) {
    if (!from || !to || to < from)
      return setMsg(tr("خطأ: اختر نطاق تواريخ صحيح"));
    const dates = daysBetween(from, to);
    if (dates.length > 366) return setMsg(tr("خطأ: النطاق أكبر من سنة"));
    if (
      !window.confirm(
        `${blocked ? tr("إغلاق") : tr("فتح")} ${dates.length} ${tr("يوم؟")}`,
      )
    )
      return;
    setBusy(true);
    setMsg("");
    try {
      const { data } = await api.put("/availability/block-bulk", {
        dates,
        blocked,
        reason: reason || undefined,
      });
      const failed = data.results
        .filter((r: { ok: boolean }) => !r.ok)
        .map((r: { date: string }) => r.date)
        .join(tr("، "));
      setMsg(
        `✓ ${tr("تم تطبيق")} ${data.applied} ${tr("يوم")}` +
          (data.failed
            ? ` — ${tr("تعذّر:")} ${failed} (${tr("عليها حجز مؤكد")})`
            : ""),
      );
    } catch (e) {
      setMsg(tr("خطأ: ") + errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  const iStyle = {
    padding: "7px 10px",
    border: "0.5px solid var(--dk-bd-d0d0c8, #d0d0c8)",
    borderRadius: 8,
    fontSize: 13,
    fontFamily: "inherit",
  };
  return (
    <div
      className="ad-settings-section ad-settings-block"
      style={{
        borderColor: "var(--dk-bd-faeeda, #faeeda)",
        background: "var(--dk-bg-fffbf2, #fffbf2)",
      }}
    >
      <div
        className="ad-settings-section-title"
        style={{
          color: "var(--dk-tx-854f0b, #854f0b)",
          borderColor: "var(--dk-bd-faeeda, #faeeda)",
        }}
      >
        {tr("إغلاق أيام (صيانة / إجازة)")}
      </div>
      <p
        style={{
          fontSize: 13,
          color: "#666",
          marginBottom: 8,
          lineHeight: 1.6,
        }}
      >
        {tr(
          "الأيام المغلقة تظهر للعملاء كمحجوزة. لا يمكن إغلاق يوم عليه حجز مؤكد.",
        )}
      </p>
      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <input
          type="date"
          style={iStyle}
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <input
          type="date"
          style={iStyle}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
        <input
          style={{ ...iStyle, flex: 1, minWidth: 140 }}
          placeholder={tr("السبب (اختياري)")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <button
          className="ad-btn-primary"
          disabled={busy}
          onClick={() => run(true)}
        >
          {tr("إغلاق")}
        </button>
        <button
          className="ad-btn-ghost"
          disabled={busy}
          onClick={() => run(false)}
        >
          {tr("فتح")}
        </button>
      </div>
      {msg && (
        <div
          style={{
            marginTop: 10,
            fontSize: 13,
            fontWeight: 500,
            color: msg.startsWith("✓") ? "#3B6D11" : "#A32D2D",
          }}
        >
          {msg}
        </div>
      )}
    </div>
  );
}

function SettingsTab({
  settings,
  saveSettings,
}: {
  settings: Settings;
  saveSettings: (s: Partial<Settings>) => Promise<void>;
}) {
  const [form, setForm] = useState({ ...settings });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (k: string, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setSaved(false);
  };

  // الإعدادات العامة لا تحتوي إحداثيات القاعة (لا حاجة للعملاء بها)، فنقرأها من نقطة الأدمن /settings
  const admin = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => (await api.get<ApiSettings>("/settings")).data,
  });
  const coordsLoaded = admin.data !== undefined;

  useEffect(() => {
    setForm({
      ...settings,
      latitude: admin.data?.latitude == null ? "" : String(admin.data.latitude),
      longitude:
        admin.data?.longitude == null ? "" : String(admin.data.longitude),
    });
  }, [settings, admin.data]);

  async function handleSave() {
    // اسم القاعة: بلا مسافات زائدة وغير فارغ وبحد أقصى للطول (نفس قواعد الخادم)
    const venueName = String(form.venueName ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (!venueName) {
      alert(tr("اسم القاعة مطلوب"));
      return;
    }
    if (venueName.length > 80) {
      alert(tr("اسم القاعة طويل جداً (الحد الأقصى 80 حرفاً)"));
      return;
    }
    // إحداثيات القاعة (اختيارية وتُدخل معاً): تُستخدم لتوقعات الطقس
    const latT = String(form.latitude ?? "").trim(),
      lngT = String(form.longitude ?? "").trim();
    if ((latT === "") !== (lngT === "")) {
      alert(tr("أدخل خط العرض وخط الطول معاً أو اتركهما فارغين"));
      return;
    }
    if (latT !== "") {
      const la = Number(latT.replace(",", ".")),
        lo = Number(lngT.replace(",", "."));
      if (!Number.isFinite(la) || la < -90 || la > 90) {
        alert(tr("خط العرض يجب أن يكون رقماً بين -90 و90"));
        return;
      }
      if (!Number.isFinite(lo) || lo < -180 || lo > 180) {
        alert(tr("خط الطول يجب أن يكون رقماً بين -180 و180"));
        return;
      }
    }
    setSaving(true);
    try {
      // إن لم تُحمَّل الإحداثيات بعد لا نرسلها إطلاقاً، حتى لا تُمسح بالخطأ
      const { latitude, longitude, ...rest } = form;
      await saveSettings({
        ...rest,
        ...(coordsLoaded ? { latitude, longitude } : {}),
        venueName,
        totalPrice: Number(form.totalPrice),
        depositAmount: Number(form.depositAmount),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      alert(tr("خطأ في الحفظ: ") + errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  const iStyle: React.CSSProperties = {
    width: "100%",
    padding: "7px 10px",
    border: "0.5px solid #ccc",
    borderRadius: 8,
    fontSize: 13.5,
    direction: "rtl",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "inherit",
    background: "var(--dk-bg-ffffff, #fff)",
    color: "var(--dk-tx-111111, #111)",
  };
  const lStyle: React.CSSProperties = {
    fontSize: 12,
    color: "#666",
    display: "block",
    marginBottom: 3,
  };
  const gStyle = { marginBottom: 0 };

  return (
    <div className="ad-settings-wrap">
      <div className="ad-settings-section">
        <div className="ad-settings-section-title">{tr("بيانات القاعة")}</div>
        <div className="ad-settings-grid">
          <div style={gStyle}>
            <label style={lStyle}>{tr("اسم القاعة")}</label>
            <input
              style={iStyle}
              value={form.venueName || ""}
              onChange={(e) => set("venueName", e.target.value)}
              maxLength={80}
              required
              data-testid="hall-name-input"
              placeholder={tr("قاعة الأفراح")}
            />
          </div>
          <div style={gStyle}>
            <label style={lStyle}>{tr("رقم الهاتف")}</label>
            <input
              style={{ ...iStyle, direction: "ltr" }}
              value={form.phone || ""}
              onChange={(e) => set("phone", e.target.value)}
              placeholder="0599000000"
              type="tel"
            />
          </div>
          <div style={gStyle}>
            <label style={lStyle}>{tr("رقم واتساب (يظهر للعميل)")}</label>
            <input
              style={{ ...iStyle, direction: "ltr" }}
              value={form.whatsappPhone || ""}
              onChange={(e) => set("whatsappPhone", e.target.value)}
              placeholder="970593673553"
              type="tel"
            />
            <div
              style={{
                fontSize: 11,
                color: "#aaa",
                marginTop: 3,
                lineHeight: 1.5,
              }}
            >
              {tr(
                "بصيغة دولية بدون + أو 00، ويظهر به زر واتساب العائم للعملاء",
              )}
            </div>
          </div>
          <div style={gStyle}>
            <label style={lStyle}>{tr("العنوان")}</label>
            <input
              style={iStyle}
              value={form.address || ""}
              onChange={(e) => set("address", e.target.value)}
              placeholder={tr("المدينة، الحي...")}
            />
          </div>
          <div style={gStyle}>
            <label style={lStyle}>{tr("خط العرض (للطقس)")}</label>
            <input
              style={{ ...iStyle, direction: "ltr" }}
              value={form.latitude || ""}
              onChange={(e) => set("latitude", e.target.value)}
              placeholder="31.5326"
              inputMode="decimal"
            />
          </div>
          <div style={gStyle}>
            <label style={lStyle}>{tr("خط الطول (للطقس)")}</label>
            <input
              style={{ ...iStyle, direction: "ltr" }}
              value={form.longitude || ""}
              onChange={(e) => set("longitude", e.target.value)}
              placeholder="35.0998"
              inputMode="decimal"
            />
          </div>
          <div style={{ ...gStyle, gridColumn: "1 / -1" }}>
            <div style={{ fontSize: 11, color: "#aaa", lineHeight: 1.5 }}>
              {tr(
                "اختيارية: تُستخدم لعرض توقعات الطقس للعميل يوم مناسبته. من خرائط Google اضغط مطولاً على موقع القاعة وانسخ الرقمين. بدونها لا تظهر التوقعات.",
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="ad-settings-section">
        <div className="ad-settings-section-title">
          {tr("الأسعار والمدفوعات")}
        </div>
        <div className="ad-settings-grid">
          <div style={gStyle}>
            <label style={lStyle}>{tr("السعر العام للحجز (₪)")}</label>
            <input
              type="number"
              style={iStyle}
              value={form.totalPrice || ""}
              onChange={(e) => set("totalPrice", e.target.value)}
              min={0}
            />
            <div
              style={{
                fontSize: 11,
                color: "#aaa",
                marginTop: 3,
                lineHeight: 1.5,
              }}
            >
              {tr("يُطبّق تلقائياً على كل حجز جديد من العملاء")}
            </div>
          </div>
          <div style={gStyle}>
            <label style={lStyle}>{tr("قيمة العربون (₪)")}</label>
            <input
              type="number"
              style={iStyle}
              value={form.depositAmount || ""}
              onChange={(e) => set("depositAmount", e.target.value)}
              min={0}
            />
            <div
              style={{
                fontSize: 11,
                color: "#aaa",
                marginTop: 3,
                lineHeight: 1.5,
              }}
            >
              {tr("المبلغ المطلوب لتأكيد الحجز")}
            </div>
          </div>
        </div>
        <div className="ad-settings-preview">
          <div className="ad-settings-preview-title">
            {tr("معاينة — كيف يظهر للعميل")}
          </div>
          <div className="ad-settings-preview-body">
            <div className="ad-settings-preview-row">
              <span>{tr("إجمالي الحجز")}</span>
              <span>{Number(form.totalPrice || 0).toLocaleString()} ₪</span>
            </div>
            <div className="ad-settings-preview-row">
              <span>{tr("العربون المطلوب الآن")}</span>
              <span
                style={{
                  color: "var(--dk-tx-185fa5, #185FA5)",
                  fontWeight: 500,
                }}
              >
                {Number(form.depositAmount || 0).toLocaleString()} ₪
              </span>
            </div>
            <div
              className="ad-settings-preview-row"
              style={{ borderBottom: "none", color: "#aaa", fontSize: 12 }}
            >
              <span>{tr("المتبقي عند الاستلام")}</span>
              <span>
                {Math.max(
                  0,
                  (Number(form.totalPrice) || 0) -
                    (Number(form.depositAmount) || 0),
                ).toLocaleString()}{" "}
                ₪
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="ad-settings-section ad-settings-notes">
        <div className="ad-settings-section-title">
          {tr("ملاحظات تظهر للعميل (اختياري)")}
        </div>
        <textarea
          style={{ ...iStyle, minHeight: 64, resize: "vertical" }}
          value={form.notes || ""}
          onChange={(e) => set("notes", e.target.value)}
          placeholder={tr("مثال: يرجى التواصل قبل 3 أيام من الموعد...")}
        />
      </div>

      <div
        className="ad-settings-actions"
        style={{ display: "flex", alignItems: "center", gap: 12 }}
      >
        <button
          onClick={handleSave}
          disabled={saving}
          className="ad-btn-primary"
          style={{ padding: "8px 26px", fontSize: 14 }}
        >
          <BusyLabel busy={saving}>{tr("حفظ التغييرات")}</BusyLabel>
        </button>
        {saved && (
          <span
            style={{
              fontSize: 13,
              color: "var(--dk-tx-3b6d11, #3B6D11)",
              fontWeight: 500,
            }}
          >
            {tr("✓ تم الحفظ بنجاح")}
          </span>
        )}
      </div>

      <BlockDatesCard />
    </div>
  );
}

export default function AdminDashboard() {
  const { addBooking, updateBooking, deleteBooking, completeBooking } =
    useBookingActions();
  const {
    data: dash,
    loading: loadB,
    error: dashError,
    refetch: refetchDash,
  } = useDashboard();
  const {
    requests,
    loading: loadR,
    error: reqError,
    refetch: refetchReq,
    acceptRequest,
    rejectRequest,
  } = usePendingRequests();
  const { settings, saveSettings } = useSettings();

  const navigate = useNavigate();
  const { logout } = useAuth();
  const [activeTab, setActiveTab] = useState<string>("bookings");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<Booking | "add" | null>(null);
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [confirmEnd, setConfirmEnd] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [detailReq, setDetailReq] = useState<Booking | null>(null);
  const [acting, setActing] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [donePage, setDonePage] = useState(1);
  const [q, setQ] = useState("");
  const qRef = useRef("");
  useEffect(() => {
    const h = setTimeout(() => {
      const v = search.trim();
      if (v !== qRef.current) {
        qRef.current = v;
        setQ(v);
        setPage(1);
      }
    }, 300);
    return () => clearTimeout(h);
  }, [search]);

  const active = useBookingsPage({
    status: "CONFIRMED",
    filter,
    search: q,
    page,
  });
  const done = useBookingsPage({ status: "COMPLETED", page: donePage });
  const completed = done.rows;

  // الإحصائيات من GET /dashboard (محسوبة في الخادم)
  const stats = useMemo(() => {
    const a = dash?.active;
    return {
      total: a?.count ?? 0,
      urgent: a?.urgent ?? 0,
      partial: a?.partial ?? 0,
      paid: a?.paid ?? 0,
      totalRev: a?.revenue ?? 0,
      collected: a?.collected ?? 0,
      remaining: a?.remaining ?? 0,
    };
  }, [dash]);
  const displayed = active.rows;

  async function handleSave(form: any) {
    setSaving(true);
    try {
      form.id ? await updateBooking(form.id, form) : await addBooking(form);
      setModal(null);
    } catch (e) {
      alert(tr("خطأ: ") + errMsg(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    try {
      await deleteBooking(id);
      setConfirmDel(null);
    } catch (e) {
      alert(tr("خطأ: ") + errMsg(e));
    }
  }

  async function handleComplete(id: number) {
    try {
      await completeBooking(id);
      setConfirmEnd(null);
    } catch (e) {
      alert(tr("خطأ: ") + errMsg(e));
    }
  }

  async function handleAccept(id: number) {
    setActing("accept");
    try {
      await acceptRequest(id);
      setDetailReq(null);
    } catch (e) {
      alert(tr("خطأ: ") + errMsg(e));
    } finally {
      setActing(null);
    }
  }

  async function handleReject(id: number) {
    setActing("reject");
    try {
      await rejectRequest(id);
      setDetailReq(null);
    } catch (e) {
      alert(tr("خطأ: ") + errMsg(e));
    } finally {
      setActing(null);
    }
  }

  if (loadB && loadR) return <LoadingSpinner variant="page" />;
  if (dashError && !dash)
    return (
      <LoadError
        variant="page"
        error={dashError}
        onRetry={() => {
          void refetchDash();
          void refetchReq();
        }}
      />
    );

  const filterBtns = [
    { key: "all", label: `${tr("الكل")} (${stats.total})` },
    { key: "urgent", label: `${tr("عاجل")} (${stats.urgent})` },
    { key: "partial", label: `${tr("جزئي")} (${stats.partial})` },
    { key: "paid", label: `${tr("مكتمل الدفع")} (${stats.paid})` },
  ];

  const TABS = [
    { key: "bookings", label: tr("الحجوزات النشطة"), count: stats.total },
    {
      key: "requests",
      label: tr("طلبات معلقة"),
      count: requests.length,
      highlight: requests.length > 0,
    },
    {
      key: "completed",
      label: tr("المكتمل"),
      count: dash?.counts.completed ?? 0,
    },
    { key: "settings", label: tr("الإعدادات"), count: null },
  ];

  return (
    <div className="ad-page">
      <div className="ad-inner">
        {/* ── Header ── */}
        <div className="ad-header">
          <div className="hb-brand-row">
            <img
              className="hb-brand-icon"
              src="/favicon.svg"
              alt="Afrah"
              width="40"
              height="40"
            />
            <div>
              <div className="ad-header-title">{tr("لوحة التحكم")}</div>
              <div className="ad-header-sub">{settings.venueName}</div>
            </div>
          </div>
          <div className="ad-header-actions hb-nav-desktop">
            <button className="ad-btn-primary" onClick={() => setModal("add")}>
              <LuCalendarPlus className="hb-ico" aria-hidden="true" />
              {tr("حجز جديد")}
            </button>
            <AdminTools />
            <button
              className="ad-btn-ghost hb-nav-accent"
              onClick={() => navigate("/admin/reports")}
            >
              <LuChartColumn className="hb-ico" aria-hidden="true" />
              {tr("التقارير")}
            </button>
            <button
              className="ad-btn-ghost"
              onClick={() => {
                logout();
                navigate("/admin/login");
              }}
            >
              <LuLogOut className="hb-ico" aria-hidden="true" />
              {tr("خروج")}
            </button>
          </div>
          <AdminMobileNav
            onNewBooking={() => setModal("add")}
            hallName={settings.venueName}
          />
        </div>

        {/* ── إحصائيات ── */}
        <div className="ad-stats">
          <StatCard label={tr("الحجوزات النشطة")} value={stats.total} />
          <StatCard
            label={tr("إجمالي الإيرادات")}
            value={stats.totalRev.toLocaleString() + " ₪"}
            sub={`${tr("محصّل:")} ${stats.collected.toLocaleString()} ₪`}
            subColor="#3B6D11"
          />
          <StatCard
            label={tr("متبقي غير محصّل")}
            value={stats.remaining.toLocaleString() + " ₪"}
            sub={`${stats.partial + stats.urgent} ${tr("عميل لم يكمل")}`}
            subColor="#854F0B"
          />
          <StatCard
            label={tr("طلبات معلقة")}
            value={requests.length}
            sub={requests.length > 0 ? tr("تحتاج مراجعة") : tr("لا توجد طلبات")}
            subColor={requests.length > 0 ? "#854F0B" : "#3B6D11"}
          />
        </div>

        {/* ── تنبيهات ── */}
        {requests.length > 0 && (
          <div
            className="ad-alert ad-alert-pending"
            onClick={() => setActiveTab("requests")}
          >
            <div
              className="ad-alert-dot"
              style={{ background: "var(--dk-bg-185fa5, #185FA5)" }}
            />
            <div className="ad-alert-text">
              <strong>
                {requests.length} {tr("طلب حجز جديد")}
              </strong>{" "}
              {tr("بانتظار موافقتك —")}{" "}
              <span className="ad-alert-link">{tr("اضغط للمراجعة")}</span>
            </div>
          </div>
        )}
        {stats.urgent > 0 && (
          <div className="ad-alert">
            <div className="ad-alert-dot" />
            <div className="ad-alert-text">
              <strong>{tr("تنبيه:")} </strong>
              {stats.urgent}{" "}
              {tr("عميل موعده خلال أقل من 7 أيام ولم يكمل الدفع")}
            </div>
          </div>
        )}

        {/* ── Tabs ── */}
        <div className="ad-tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`ad-tab${activeTab === t.key ? " active" : ""}`}
              onClick={() => setActiveTab(t.key)}
            >
              {t.label}
              {t.count !== null && (
                <span
                  className={`ad-tab-count${t.highlight ? " pending" : ""}`}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ══ TAB: الحجوزات النشطة ══ */}
        {activeTab === "bookings" && (
          <>
            <div className="ad-toolbar">
              <input
                className="ad-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={tr("بحث باسم أو هاتف...")}
              />
              {filterBtns.map((f) => (
                <button
                  key={f.key}
                  className={`ad-filter-btn${filter === f.key ? " active" : ""}`}
                  onClick={() => {
                    setFilter(f.key);
                    setPage(1);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <LoadingRegion
              loading={active.loading}
              fetching={active.fetching}
              error={active.error}
              onRetry={() => void active.refetch()}
            >
              <BookingsTable
                rows={displayed}
                onEdit={(b: Booking) => setModal(b)}
                onDelete={(id: number) => setConfirmDel(id)}
                onComplete={(id: number) => setConfirmEnd(id)}
                showComplete
              />
            </LoadingRegion>
            <Pagination
              page={page}
              pageSize={active.pageSize}
              total={active.total}
              onPage={setPage}
            />
            <div className="ad-legend">
              {Object.values(STATUS_CFG).map((v) => (
                <div key={v.label} className="ad-legend-item">
                  <div
                    className="ad-legend-sq"
                    style={{
                      background: v.legendBg,
                      border: `0.5px solid ${v.legendDot}`,
                    }}
                  />
                  {v.label}
                </div>
              ))}
              <div className="ad-legend-item">
                <div
                  className="ad-legend-sq"
                  style={{
                    background: "var(--dk-bg-e6f1fb, #E6F1FB)",
                    border: "0.5px solid var(--dk-bd-185fa5, #185FA5)",
                  }}
                />
                {tr('زر "إنهاء" — ينقل الحجز لقسم المكتمل')}
              </div>
            </div>
          </>
        )}

        {/* ══ TAB: الطلبات المعلقة ══ */}
        {activeTab === "requests" && (
          <div className="ad-requests-section">
            {loadR ? (
              <LoadingSpinner variant="block" />
            ) : reqError && requests.length === 0 ? (
              <LoadError error={reqError} onRetry={() => void refetchReq()} />
            ) : requests.length === 0 ? (
              <div className="ad-requests-empty">
                <div className="ad-requests-empty-icon">✓</div>
                <div className="ad-requests-empty-title">
                  {tr("لا توجد طلبات معلقة")}
                </div>
                <div className="ad-requests-empty-sub">
                  {tr("كل الطلبات تمت معالجتها")}
                </div>
              </div>
            ) : (
              <div className="ad-requests-grid">
                {requests.map((req) => {
                  const days = daysUntil(req.date);
                  return (
                    <div
                      key={req.id}
                      className={`ad-req-card${days >= 0 && days <= 14 ? " urgent" : ""}`}
                    >
                      <div className="ad-req-card-header">
                        <div className="ad-req-avatar">
                          {req.name?.charAt(0) || "؟"}
                        </div>
                        <div className="ad-req-card-info">
                          <div className="ad-req-name">{req.name}</div>
                          <div className="ad-req-phone">{req.phone}</div>
                        </div>
                        <div className="ad-req-time">
                          {timeAgo(req.createdAt)}
                        </div>
                      </div>
                      <div className="ad-req-card-body">
                        <div className="ad-req-detail-item">
                          <span className="ad-req-detail-key">
                            {tr("التاريخ")}
                          </span>
                          <span
                            className="ad-req-detail-val"
                            style={{ fontWeight: 500 }}
                          >
                            {fmtDateLong(req.date)}
                          </span>
                        </div>
                        <div className="ad-req-detail-item">
                          <span className="ad-req-detail-key">
                            {tr("المناسبة")}
                          </span>
                          <span className="ad-req-detail-val">
                            {tr(req.event)}
                          </span>
                        </div>
                        <div className="ad-req-detail-item">
                          <span className="ad-req-detail-key">
                            {tr("أيام متبقية")}
                          </span>
                          <span
                            className={`ad-req-detail-val ${days <= 7 ? "color-red" : days <= 30 ? "color-amber" : "color-green"}`}
                          >
                            {days > 0
                              ? `${days} ${tr("يوم")}`
                              : days === 0
                                ? tr("اليوم")
                                : tr("تاريخ مضى")}
                          </span>
                        </div>
                        {req.payMethod && req.payMethod !== "معلق" && (
                          <div className="ad-req-detail-item">
                            <span className="ad-req-detail-key">
                              {tr("طريقة الدفع")}
                            </span>
                            <span
                              className="ad-req-detail-val"
                              style={{
                                fontWeight: 500,
                                color: "var(--dk-tx-185fa5, #185fa5)",
                              }}
                            >
                              {tr(req.payMethod)}
                            </span>
                          </div>
                        )}
                        {req.notes && (
                          <div className="ad-req-notes-inline">
                            <span className="ad-req-detail-key">
                              {tr("ملاحظات")}
                            </span>
                            <span className="ad-req-detail-val">
                              {req.notes}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="ad-req-card-actions">
                        <button
                          className="ad-req-accept"
                          onClick={() => handleAccept(req.id)}
                          disabled={acting !== null}
                        >
                          {tr("قبول ✓")}
                        </button>
                        <button
                          className="ad-req-reject"
                          onClick={() => handleReject(req.id)}
                          disabled={acting !== null}
                        >
                          {tr("رفض ✕")}
                        </button>
                        <button
                          className="ad-req-details"
                          onClick={() => setDetailReq(req)}
                        >
                          {tr("تفاصيل")}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ══ TAB: المكتمل ══ */}
        {activeTab === "completed" && (
          <>
            <div style={{ fontSize: 13, color: "#888", marginBottom: 12 }}>
              {done.total > 0 ? `${done.total} ${tr("حجز مكتمل")}` : ""}
            </div>
            {done.loading ? (
              <LoadingSpinner variant="block" />
            ) : done.error && done.total === 0 ? (
              <LoadError
                error={done.error}
                onRetry={() => void done.refetch()}
              />
            ) : done.total === 0 ? (
              <div className="ad-requests-empty">
                <div
                  className="ad-requests-empty-icon"
                  style={{
                    background: "var(--dk-bg-e6f1fb, #E6F1FB)",
                    color: "var(--dk-tx-185fa5, #185FA5)",
                  }}
                >
                  ○
                </div>
                <div className="ad-requests-empty-title">
                  {tr("لا توجد حجوزات مكتملة")}
                </div>
                <div className="ad-requests-empty-sub">
                  {tr("الحجوزات المنتهية ستظهر هنا")}
                </div>
              </div>
            ) : (
              <div className="ad-table-wrap">
                <div className="ad-table-scroll">
                  <table className="ad-table">
                    <thead>
                      <tr>
                        {[
                          tr("العميل"),
                          tr("التاريخ"),
                          tr("المناسبة"),
                          tr("المبلغ الكلي"),
                          tr("المدفوع"),
                          tr("طريقة الدفع"),
                          tr("ملاحظات"),
                        ].map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {completed.map((b) => (
                        <tr
                          key={b.id}
                          style={{
                            borderBottom:
                              "0.5px solid var(--dk-bd-f0f0e8, #F0F0E8)",
                          }}
                        >
                          <td>
                            <div className="ad-cell-name">{b.name}</div>
                            <div className="ad-cell-phone">{b.phone}</div>
                          </td>
                          <td className="ad-cell-date">{fmtDate(b.date)}</td>
                          <td>{tr(b.event)}</td>
                          <td className="ad-cell-amount">
                            {(b.total || 0).toLocaleString()} ₪
                          </td>
                          <td className="ad-cell-green">
                            {(b.deposit || 0).toLocaleString()} ₪
                          </td>
                          <td style={{ fontSize: 12, color: "#666" }}>
                            {tr(b.payMethod)}
                          </td>
                          <td
                            style={{
                              fontSize: 12,
                              color: "#888",
                              maxWidth: 160,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {b.notes || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={donePage}
                  pageSize={done.pageSize}
                  total={done.total}
                  onPage={setDonePage}
                />
              </div>
            )}
          </>
        )}

        {/* ══ TAB: الإعدادات ══ */}
        {activeTab === "settings" && (
          <SettingsTab settings={settings} saveSettings={saveSettings} />
        )}
      </div>

      {/* ── Modals ── */}
      {modal && (
        <BookingModal
          booking={modal === "add" ? null : modal}
          onSave={handleSave}
          onClose={() => setModal(null)}
          saving={saving}
          defaultTotal={settings.totalPrice}
          defaultDeposit={settings.depositAmount}
        />
      )}

      {detailReq && (
        <RequestDetailModal
          request={detailReq}
          onAccept={handleAccept}
          onReject={handleReject}
          onClose={() => setDetailReq(null)}
          acting={acting}
        />
      )}

      {confirmDel && (
        <div className="ad-overlay">
          <div className="ad-confirm">
            <h3>{tr("تأكيد الحذف")}</h3>
            <p>{tr("هل أنت متأكد؟ لا يمكن التراجع عن هذا الإجراء.")}</p>
            <div className="ad-confirm-actions">
              <button
                className="ad-confirm-delete"
                onClick={() => handleDelete(confirmDel)}
              >
                {tr("نعم، احذف")}
              </button>
              <button
                className="ad-confirm-cancel"
                onClick={() => setConfirmDel(null)}
              >
                {tr("إلغاء")}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmEnd && (
        <div className="ad-overlay">
          <div className="ad-confirm">
            <h3>{tr("تأكيد إنهاء الحجز")}</h3>
            <p>
              {tr(
                'سيتم نقل هذا الحجز إلى قسم "المكتمل" ولن يظهر في القائمة النشطة.',
              )}
            </p>
            <div className="ad-confirm-actions">
              <button
                className="ad-confirm-complete"
                onClick={() => handleComplete(confirmEnd)}
              >
                {tr("نعم، أنهِ الحجز")}
              </button>
              <button
                className="ad-confirm-cancel"
                onClick={() => setConfirmEnd(null)}
              >
                {tr("إلغاء")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
