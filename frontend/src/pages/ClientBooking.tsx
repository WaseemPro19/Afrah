//هاد الصفحة الرئيسية للعميل لاختيار الشهر واليوم من التقويم مع تمييز الأيام المحجوزة والعطل
// بعدها بعبي نموذج الحجز وبيرسل الطلب وبتظهر شاشة نجاح الحجز مع بطاقة الطقس وزر واتساب
import { tr, dateLocale } from "../prefs/i18n";
import { useState, useMemo, useEffect } from "react";
import { api, errMsg } from "../api/client";
import { labelToPay } from "../api/adapters";
import {
  useBookedDates,
  useEventTypes,
  useSettings,
} from "../hooks/useBookings";
import "../styles/ClientBooking.css";
import "../styles/Extras.css";
import ThemeToggle from "../components/ThemeToggle";
import BusyLabel from "../components/BusyLabel";
import LoadError from "../components/LoadError";
import WeatherCard from "../components/WeatherCard";
import LoadingSpinner from "../components/LoadingSpinner";
import { waDigits, waLink } from "../utils/whatsapp";

const MONTH_LABELS = [
  tr("يناير"),
  tr("فبراير"),
  tr("مارس"),
  tr("أبريل"),
  tr("مايو"),
  tr("يونيو"),
  tr("يوليو"),
  tr("أغسطس"),
  tr("سبتمبر"),
  tr("أكتوبر"),
  tr("نوفمبر"),
  tr("ديسمبر"),
];

// 12 شهراً من الشهر الحالي، والأشهر المنتهية تختفي تلقائياً
function generateMonths(count = 12) {
  const today = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() + i, 1);
    return {
      label: MONTH_LABELS[d.getMonth()],
      year: d.getFullYear(),
      month: d.getMonth(),
    };
  });
}

const DAY_NAMES = [
  tr("الأحد"),
  tr("الاثنين"),
  tr("الثلاثاء"),
  tr("الأربعاء"),
  tr("الخميس"),
  tr("الجمعة"),
  tr("السبت"),
];
const EVENT_TYPES = ["زفاف", "خطوبة", "عيد ميلاد", "اجتماع", "أخرى"];

function padDate(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const STEPS = ["months", "calendar", "form", "success"];

export default function ClientBooking() {
  const eventTypes = useEventTypes(EVENT_TYPES);
  const {
    bookedDates,
    holidays,
    loading: loadingDates,
    error: datesError,
    refetch: refetchDates,
  } = useBookedDates();
  const MONTHS = useMemo(() => generateMonths(12), []);
  // أسماء العطل لكل يوم (من خدمة العطل نفسها، وقد يجتمع أكثر من اسم في يوم واحد)
  const holidayMap = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const h of holidays) {
      const names = (m[h.date] ??= []);
      if (!names.includes(h.name)) names.push(h.name);
    }
    return m;
  }, [holidays]);
  const {
    settings,
    loading: loadingSettings,
    error: settingsError,
    refetch: refetchSettings,
  } = useSettings();

  const [toast, setToast] = useState("");
  const [step, setStep] = useState("months");
  const [selectedMonth, setSelectedMonth] = useState<{
    label: string;
    year: number;
    month: number;
    available: number;
  } | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  // تفاصيل العطلة التي ضغط عليها المستخدم (تظهر على الجوال أسفل التقويم)
  const [holidayNote, setHolidayNote] = useState<{
    date: string;
    names: string[];
  } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 1000);
    return () => clearTimeout(timer);
  }, [toast]);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    event: "زفاف",
    notes: "",
    payMethod: "",
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const monthsWithCount = useMemo(
    () =>
      MONTHS.map((m) => {
        const days = new Date(m.year, m.month + 1, 0).getDate();
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        let count = 0;
        for (let d = 1; d <= days; d++) {
          const ds = padDate(m.year, m.month, d);
          if (
            new Date(m.year, m.month, d) >= today &&
            !bookedDates.includes(ds)
          )
            count++;
        }
        return { ...m, available: count };
      }),
    [bookedDates],
  );

  const calDays = useMemo(() => {
    if (!selectedMonth) return [];
    const { year, month } = selectedMonth;
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = padDate(year, month, d);
      const date = new Date(year, month, d);
      cells.push({
        day: d,
        dateStr,
        isPast: date < today,
        isBooked: bookedDates.includes(dateStr),
        isToday: date.getTime() === today.getTime(),
        holidays: holidayMap[dateStr] ?? [],
      });
    }
    return cells;
  }, [selectedMonth, bookedDates, holidayMap]);

  function selectMonth(m: {
    label: string;
    year: number;
    month: number;
    available: number;
  }) {
    if (m.available === 0) return;
    setSelectedMonth(m);
    setSelectedDate(null);
    setHolidayNote(null);
    setStep("calendar");
    setTimeout(
      () =>
        document
          .getElementById("cal-section")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  }

  function selectDay(
    cell: { dateStr: string; isPast: boolean; isBooked: boolean } | null,
  ) {
    if (!cell || cell.isPast || cell.isBooked) return;
    setSelectedDate(cell.dateStr);
    setStep("form");
    setTimeout(
      () =>
        document
          .getElementById("form-section")
          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = tr("الاسم مطلوب");
    if (!form.phone.trim()) e.phone = tr("الهاتف مطلوب");
    else if (!/^0[0-9]{9}$/.test(form.phone.replace(/-/g, "")))
      e.phone = tr("رقم غير صحيح");
    return e;
  }

  async function handleSubmit() {
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/public/bookings", {
        name: form.name.trim(),
        phone: form.phone.trim(),
        event: form.event,
        date: selectedDate,
        notes: form.notes || undefined,
        payMethod: labelToPay(form.payMethod) === "CASH" ? "CASH" : "TRANSFER",
      });
      setToast(tr("تم إرسال طلب الحجز بنجاح!"));
      setStep("success");
      setTimeout(() => {
        document
          .getElementById("success-section")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err) {
      alert(tr("حدث خطأ أثناء الحجز: ") + errMsg(err));
    } finally {
      setSubmitting(false);
    }
  }

  const setF = (k: string, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const formattedDate = selectedDate
    ? new Date(selectedDate).toLocaleDateString(dateLocale, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";

  // رقم الواتساب من الإعدادات
  const whatsappPhone = waDigits(settings.whatsappPhone);

  function openWhatsapp() {
    if (!whatsappPhone) return;
    const message = `${tr("مرحباً")}\n${tr("أريد تأكيد حجزي")}\n${tr("الاسم:")} ${form.name}\n${tr("التاريخ:")} ${formattedDate}\n${tr("المناسبة:")} ${tr(form.event)}`;
    window.open(
      waLink(whatsappPhone, message),
      "_blank",
      "noopener,noreferrer",
    );
  }

  if (loadingDates || loadingSettings) return <LoadingSpinner variant="page" />;
  if (settingsError || datesError)
    return (
      <LoadError
        variant="page"
        error={settingsError ?? datesError}
        onRetry={() => {
          void refetchSettings();
          void refetchDates();
        }}
      />
    );

  return (
    <div className="cb-page">
      <div className="cb-inner">
        <div className="hb-topbar">
          <ThemeToggle />
        </div>
        {/* ── Header ── */}
        <div className="cb-header">
          <img
            className="hb-logo"
            src="/afrah-logo.svg"
            alt="Afrah"
            width="240"
            height="155"
          />
          <h1>{settings.venueName}</h1>
          <p>{tr("احجز يومك الخاص بخطوات بسيطة")}</p>
        </div>

        {/* ── Step bar ── */}
        <div className="cb-stepbar">
          {[
            { key: "months", num: 1, lbl: tr("الشهر") },
            { key: "calendar", num: 2, lbl: tr("اليوم||step") },
            { key: "form", num: 3, lbl: tr("بياناتك") },
            { key: "success", num: 4, lbl: tr("تأكيد") },
          ].map((s, i, arr) => {
            const curr = STEPS.indexOf(step);
            const mine = STEPS.indexOf(s.key);
            const done = curr > mine;
            const active = curr === mine;
            return (
              <div
                key={s.key}
                style={{ display: "flex", alignItems: "center" }}
              >
                <div className="cb-step">
                  <div
                    className={`cb-step-circle${done ? " done" : active ? " active" : ""}`}
                  >
                    {done ? "✓" : s.num}
                  </div>
                  <span
                    className={`cb-step-label${done ? " done" : active ? " active" : ""}`}
                  >
                    {s.lbl}
                  </span>
                </div>
                {i < arr.length - 1 && (
                  <div
                    className={`cb-step-line${curr > mine ? " done" : ""}`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* ── STEP 1: الأشهر ── */}
        <div className="cb-card">
          <span className="cb-section-label">{tr("اختر الشهر")}</span>
          <div className="cb-months-grid">
            {monthsWithCount.map((m, i) => {
              const isActive = selectedMonth?.label === m.label;
              const noAvail = m.available === 0;
              const badgeCls =
                m.available > 5
                  ? "avail-high"
                  : m.available > 0
                    ? "avail-low"
                    : "avail-none";
              return (
                <div
                  key={i}
                  className={`cb-month-tile${isActive ? " active" : ""}${noAvail ? " disabled" : ""}`}
                  onClick={() => selectMonth(m)}
                >
                  <div className="cb-month-name">{m.label}</div>
                  <div className="cb-month-year">{m.year}</div>
                  <div className={`cb-month-badge ${badgeCls}`}>
                    {m.available > 0
                      ? `${m.available} ${tr("متاح")}`
                      : tr("محجوز")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── STEP 2: التقويم ── */}
        {(step === "calendar" || step === "form" || step === "success") &&
          selectedMonth && (
            <div id="cal-section" className="cb-card">
              <div className="cb-cal-header">
                <span className="cb-section-label" style={{ margin: 0 }}>
                  {tr("اختر اليوم —")} {selectedMonth.label}{" "}
                  {selectedMonth.year}
                </span>
                <button
                  className="cb-cal-change-btn"
                  onClick={() => {
                    setStep("months");
                    setSelectedDate(null);
                  }}
                >
                  {tr("تغيير الشهر")}
                </button>
              </div>
              <div className="cb-day-names">
                {DAY_NAMES.map((d) => (
                  <div key={d} className="cb-day-name">
                    {d}
                  </div>
                ))}
              </div>
              <div className="cb-days-grid">
                {calDays.map((cell, i) => {
                  if (!cell) return <div key={i} className="cb-day empty" />;
                  const isSel = selectedDate === cell.dateStr;
                  const cls = [
                    "cb-day",
                    isSel ? "selected" : "",
                    !isSel && cell.isPast ? "past" : "",
                    !isSel && cell.isBooked ? "booked" : "",
                    cell.isToday && !isSel ? "today" : "",
                    cell.holidays.length ? "holiday" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <div
                      key={i}
                      className={cls}
                      onClick={() => {
                        if (cell.holidays.length)
                          setHolidayNote({
                            date: cell.dateStr,
                            names: cell.holidays,
                          });
                        selectDay(cell);
                      }}
                      title={cell.holidays.join("، ") || undefined}
                    >
                      {cell.holidays.length ? (
                        <>
                          <span className="cb-day-num">{cell.day}</span>
                          <span className="cb-hol">
                            <span className="cb-hol-name">
                              {cell.holidays[0]}
                            </span>
                            {cell.holidays.length > 1 && (
                              <span className="cb-hol-more">
                                +{cell.holidays.length - 1}
                              </span>
                            )}
                          </span>
                        </>
                      ) : (
                        cell.day
                      )}
                    </div>
                  );
                })}
              </div>
              {holidayNote && (
                <div className="cb-hol-note" role="status">
                  <b>
                    {new Date(
                      `${holidayNote.date}T00:00:00`,
                    ).toLocaleDateString(dateLocale, {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                    })}
                  </b>
                  <span>{holidayNote.names.join("، ")}</span>
                </div>
              )}
              <div className="cb-cal-legend">
                {[
                  {
                    bg: "var(--dk-bg-eaf3de, #EAF3DE)",
                    border: "var(--dk-bd-3b6d11, #3B6D11)",
                    lbl: tr("متاح"),
                  },
                  {
                    bg: "var(--dk-bg-fcebeb, #FCEBEB)",
                    border: "var(--dk-bd-e24b4a, #E24B4A)",
                    lbl: tr("محجوز"),
                  },
                  {
                    bg: "var(--dk-bg-185fa5, #185FA5)",
                    border: "var(--dk-bd-185fa5, #185FA5)",
                    lbl: tr("مختار"),
                  },
                ].map((l) => (
                  <div key={l.lbl} className="cb-legend-item">
                    <div
                      className="cb-legend-dot"
                      style={{
                        background: l.bg,
                        border: `0.5px solid ${l.border}`,
                      }}
                    />
                    {l.lbl}
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* ── STEP 3: النموذج ── */}
        {(step === "form" || step === "success") && selectedDate && (
          <div id="form-section" className="cb-card">
            <span className="cb-section-label">{tr("بيانات الحجز")}</span>
            <div className="cb-date-badge">
              <div className="cb-date-badge-dot" />
              <div>
                <div className="cb-date-badge-title">{tr("تاريخ الحجز")}</div>
                <div className="cb-date-badge-val">{formattedDate}</div>
                {(holidayMap[selectedDate] ?? []).length > 0 && (
                  <div className="cb-date-badge-hol">
                    {holidayMap[selectedDate].join("، ")}
                  </div>
                )}
              </div>
            </div>
            {step === "form" && <WeatherCard date={selectedDate} />}
            {[
              {
                k: "name",
                lbl: tr("الاسم الكامل *"),
                ph: tr("أدخل اسمك الكامل"),
                type: "text",
              },
              {
                k: "phone",
                lbl: tr("رقم الهاتف *"),
                ph: "0599000000",
                type: "tel",
              },
            ].map((f) => (
              <div key={f.k} className="cb-field">
                <label>{f.lbl}</label>
                <input
                  className={`cb-input${(errors as Record<string, string | undefined>)[f.k] ? " error" : ""}`}
                  type={f.type}
                  value={(form as Record<string, string>)[f.k]}
                  onChange={(e) => setF(f.k, e.target.value)}
                  placeholder={f.ph}
                />
                {(errors as Record<string, string | undefined>)[f.k] && (
                  <div className="cb-field-error">
                    {(errors as Record<string, string | undefined>)[f.k]}
                  </div>
                )}
              </div>
            ))}
            <div className="cb-field">
              <label>{tr("نوع المناسبة")}</label>
              <select
                className="cb-input"
                value={form.event}
                onChange={(e) => setF("event", e.target.value)}
              >
                {eventTypes.map((v) => (
                  <option key={v} value={v}>
                    {tr(v)}
                  </option>
                ))}
              </select>
            </div>
            <div className="cb-field">
              <label>{tr("طريقة الدفع")}</label>
              <div className="cb-pay-methods">
                {["بنكي", "كاش"].map((method) => (
                  <button
                    key={method}
                    type="button"
                    className={`cb-pay-method-btn${form.payMethod === method ? " active" : ""}`}
                    onClick={() => setF("payMethod", method)}
                  >
                    {method === "بنكي" ? tr("🏦  بنكي") : tr("💵 كاش")}
                  </button>
                ))}
              </div>
            </div>
            <div className="cb-field" style={{ marginBottom: 16 }}>
              <label>{tr("ملاحظات (اختياري)")}</label>
              <textarea
                className="cb-input"
                style={{ resize: "vertical", minHeight: 72 }}
                value={form.notes}
                onChange={(e) => setF("notes", e.target.value)}
                placeholder={tr("أي طلبات أو تفاصيل...")}
              />
            </div>
            <div className="cb-price-box">
              <div className="cb-price-row">
                <span>{tr("إجمالي الحجز")}</span>
                <span style={{ color: "#111" }}>
                  {settings.totalPrice.toLocaleString()} ₪
                </span>
              </div>
              <div className="cb-price-row">
                <span>{tr("العربون الآن")}</span>
                <span style={{ color: "var(--dk-tx-185fa5, #185FA5)" }}>
                  {settings.depositAmount.toLocaleString()} ₪
                </span>
              </div>
              <hr className="cb-price-divider" />
              <div className="cb-price-remaining">
                <span>{tr("المتبقي عند الاستلام")}</span>
                <span>
                  {(
                    settings.totalPrice - settings.depositAmount
                  ).toLocaleString()}{" "}
                  ₪
                </span>
              </div>
            </div>
            <button
              className="cb-btn-primary"
              onClick={handleSubmit}
              disabled={submitting}
            >
              <BusyLabel busy={submitting}>{tr("تأكيد الحجز")}</BusyLabel>
            </button>
            <button
              className="cb-btn-ghost"
              onClick={() => {
                setStep("calendar");
                setSelectedDate(null);
              }}
            >
              {tr("تغيير التاريخ")}
            </button>
          </div>
        )}

        {/* ── STEP 4: النجاح ── */}
        {step === "success" && (
          <div className="cb-card cb-success" id="success-section">
            <div className="cb-success-icon">✓</div>
            <h2>{tr("تم إرسال طلب الحجز!")}</h2>
            <p>
              {tr("شكراً")} {form.name}
              {tr("! تم استلام طلبك بنجاح.")}
              <br />
              {tr("سيتواصل معك فريقنا لتأكيد الحجز ودفع العربون.")}
            </p>
            <div className="cb-summary">
              {[
                [tr("التاريخ"), formattedDate],
                [tr("المناسبة"), tr(form.event)],
                [tr("الهاتف"), form.phone],
                [
                  tr("العربون المطلوب"),
                  settings.depositAmount.toLocaleString() + " ₪",
                ],
              ].map(([k, v]) => (
                <div key={k} className="cb-summary-row">
                  <span>{k}</span>
                  <span>{v}</span>
                </div>
              ))}
            </div>

            <button
              className="cb-btn-primary"
              onClick={() => {
                setStep("months");
                setSelectedMonth(null);
                setSelectedDate(null);
                setForm({
                  name: "",
                  phone: "",
                  event: "زفاف",
                  notes: "",
                  payMethod: "",
                });
              }}
            >
              {tr("حجز جديد")}
            </button>

            {/* ── أزرار التواصل — تظهر فقط إذا وُجد رقم في الإعدادات ── */}
            {whatsappPhone && (
              <div className="flex gap-3">
                <a className="cb-btn-whatsapp" onClick={openWhatsapp}>
                  {tr("تواصل عبر واتساب لتأكيد الحجز")}
                </a>
                <a className="cb-btn-call" href={`tel:+${whatsappPhone}`}>
                  {tr("اتصال مباشر")}
                </a>
              </div>
            )}
          </div>
        )}
      </div>
      {toast && <div className="cb-toast">{toast}</div>}
      <a className="ex-account-link" href="/account">
        {tr("حسابي")}
      </a>
    </div>
  );
}
