// صفحة التقارير وبتعرض ملخص شهري وسنوي للحجوزات والمبالغ مع البحث والفلترة
// وبتتيح تصدير التقارير بصيغة PDF وحفظ نسخة من التقرير السنوي في قاعدة بيانات مونغو
import { tr, dateLocale } from "../prefs/i18n";
import { useState, useMemo, useEffect } from "react";
import { useMonthlyReport, useSettings } from "../hooks/useBookings";
import { api, errMsg } from "../api/client";
import LoadError from "../components/LoadError";
import LoadingSpinner from "../components/LoadingSpinner";
import "../styles/ReportsDashboard.css";
import exportPDF from "../utils/exportPDF";

// دوال مساعدة
const MONTH_NAMES = [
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

function fmtDate(d?: string | null) {
  if (!d) return "-";
  return new Date(d).toLocaleDateString(dateLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getPayStatus(b: { total: number; deposit: number }) {
  const rem = (b.total || 0) - (b.deposit || 0);
  if (rem === 0) return { label: tr("مدفوع بالكامل"), cls: "rp-pay-full" };
  if (b.deposit > 0) return { label: tr("دفع جزئي"), cls: "rp-pay-partial" };
  return { label: tr("غير مدفوع"), cls: "rp-pay-none" };
}

export default function ReportsDashboard() {
  const { settings } = useSettings();
  const currentYear = new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(-1);
  const [searchName, setSearchName] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const h = setTimeout(() => setDebounced(searchName.trim()), 300);
    return () => clearTimeout(h);
  }, [searchName]);

// بنجيب بيانات الحجوزات النشطة والمكتملة للسنة من الخادم والبحث كمان بصير هناك
  const {
    rows: allBookings,
    years: availableYears,
    loading,
    error: loadError,
    refetch,
    report,
  } = useMonthlyReport(selectedYear, debounced);

  // فلترة حسب السنة والشهر والاسم
  const filtered = useMemo(() => {
    return allBookings.filter((b) => {
      if (!b.date) return false;
      const d = new Date(b.date);
      if (d.getFullYear() !== selectedYear) return false;
      if (selectedMonth !== -1 && d.getMonth() !== selectedMonth) return false;
      return true;
    });
  }, [allBookings, selectedYear, selectedMonth]);

  // تجميع حسب الشهر
  const grouped = useMemo(() => {
    return MONTH_NAMES.map((name, idx) => {
      const rows = filtered
        .filter((b) => new Date(b.date).getMonth() === idx)
        .sort((a, b) => a.date.localeCompare(b.date));
      const totalAmount = rows.reduce((s, b) => s + (b.total || 0), 0);
      const collected = rows.reduce((s, b) => s + (b.deposit || 0), 0);
      return {
        month: idx,
        monthLabel: name,
        rows,
        summary: { totalAmount, collected, count: rows.length },
      };
    }).filter((g) =>
      selectedMonth === -1 ? g.rows.length > 0 : g.month === selectedMonth,
    );
  }, [filtered, selectedMonth]);

  // إحصائيات عامة
  const overview = useMemo(() => {
    const total = filtered.length;
    const totalRev = filtered.reduce((s, b) => s + (b.total || 0), 0);
    const collected = filtered.reduce((s, b) => s + (b.deposit || 0), 0);
    const fullPaid = filtered.filter(
      (b) => (b.total || 0) - (b.deposit || 0) === 0,
    ).length;
    return {
      total,
      totalRev,
      collected,
      remaining: totalRev - collected,
      fullPaid,
    };
  }, [filtered]);

  // لقطة محفوظة من التقرير السنوي في MongoDB (POST /reports/snapshot)
  const [snapMsg, setSnapMsg] = useState("");
  async function handleSnapshot() {
    try {
      await api.post("/reports/snapshot", null, {
        params: { year: selectedYear },
      });
      setSnapMsg(tr("✓ تم حفظ اللقطة"));
    } catch (e) {
      setSnapMsg(errMsg(e));
    }
    setTimeout(() => setSnapMsg(""), 4000);
  }

  function handleExport() {
    exportPDF({
      filtered,
      grouped,
      year: selectedYear,
      venueName: settings?.venueName ?? "",
    });
  }

  if (loading) return <LoadingSpinner variant="page" />;
  if (loadError && !report)
    return (
      <LoadError
        variant="page"
        error={loadError}
        onRetry={() => void refetch()}
      />
    );

  return (
    <div className="rp-page" dir="rtl">
      <div className="rp-inner">
        {/* ── Header ── */}
        <div className="rp-header">
          <div className="rp-header-text">
            <h1 className="rp-title">{tr("تقارير الحجوزات")}</h1>
            <p className="rp-subtitle">
              {tr("تحليل شامل لحجوزات القاعة حسب الشهر والسنة")}
            </p>
          </div>
          <div
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            {snapMsg && (
              <span style={{ fontSize: 12, color: "#666" }}>{snapMsg}</span>
            )}
            <button
              className="rp-export-btn"
              style={{
                background: "transparent",
                color: "inherit",
                border: "0.5px solid currentColor",
              }}
              onClick={handleSnapshot}
            >
              {tr("حفظ لقطة من التقرير")}
            </button>
            <button
              className="rp-export-btn"
              onClick={handleExport}
              disabled={filtered.length === 0}
            >
              <span className="rp-export-icon">↓</span>
              {tr("تصدير PDF")}
            </button>
          </div>
        </div>

        {/* ── فلاتر ── */}
        <div className="rp-filters">
          <div className="rp-filter-group">
            <label className="rp-filter-label">{tr("السنة")}</label>
            <select
              className="rp-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(+e.target.value)}
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div className="rp-filter-group">
            <label className="rp-filter-label">{tr("الشهر")}</label>
            <select
              className="rp-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(+e.target.value)}
            >
              <option value={-1}>{tr("كل الأشهر")}</option>
              {MONTH_NAMES.map((m, i) => (
                <option key={i} value={i}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="rp-filter-group rp-search-group">
            <label className="rp-filter-label">{tr("البحث")}</label>
            <div className="rp-search-wrap">
              <span className="rp-search-icon">⌕</span>
              <input
                className="rp-search"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder={tr("اسم العميل...")}
              />
              {searchName && (
                <button
                  className="rp-search-clear"
                  onClick={() => setSearchName("")}
                >
                  ×
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ── بطاقات الملخص ── */}
        <div className="rp-cards">
          {[
            {
              label: tr("إجمالي الحجوزات"),
              value: overview.total,
              sub: `${selectedYear}`,
              color: "blue",
            },
            {
              label: tr("إجمالي الإيرادات"),
              value: overview.totalRev.toLocaleString() + " ₪",
              sub: tr("القيمة الكلية"),
              color: "indigo",
            },
            {
              label: tr("المبلغ المحصّل"),
              value: overview.collected.toLocaleString() + " ₪",
              sub: `${overview.fullPaid} ${tr("مكتمل الدفع")}`,
              color: "green",
            },
            {
              label: tr("المتبقي غير محصّل"),
              value: overview.remaining.toLocaleString() + " ₪",
              sub: `${overview.total - overview.fullPaid} ${tr("عميل لم يكمل")}`,
              color: "amber",
            },
          ].map((c) => (
            <div key={c.label} className={`rp-card rp-card-${c.color}`}>
              <div className="rp-card-label">{c.label}</div>
              <div className="rp-card-value">{c.value}</div>
              <div className="rp-card-sub">{c.sub}</div>
            </div>
          ))}
        </div>

        {/* ── لا توجد بيانات ── */}
        {grouped.length === 0 && (
          <div className="rp-empty">
            <div className="rp-empty-icon">📋</div>
            <div className="rp-empty-title">{tr("لا توجد بيانات")}</div>
            <div className="rp-empty-sub">
              {tr("لا توجد حجوزات تطابق معايير البحث المحددة")}
            </div>
          </div>
        )}

        {/* ── جداول الأشهر ── */}
        {grouped.map(({ month, monthLabel, rows, summary }) => (
          <div key={month} className="rp-month-card">
            {/* رأس الشهر */}
            <div className="rp-month-header">
              <div className="rp-month-title">
                <span className="rp-month-name">
                  {monthLabel} {selectedYear}
                </span>
                <span className="rp-month-count">
                  {rows.length} {tr("حجز")}
                </span>
              </div>
              <div className="rp-month-stats">
                <div className="rp-mstat">
                  <span className="rp-mstat-label">{tr("الإجمالي")}</span>
                  <span className="rp-mstat-value">
                    {summary.totalAmount.toLocaleString()} ₪
                  </span>
                </div>
                <div className="rp-mstat">
                  <span className="rp-mstat-label">{tr("المحصّل")}</span>
                  <span className="rp-mstat-value rp-green">
                    {summary.collected.toLocaleString()} ₪
                  </span>
                </div>
                <div className="rp-mstat">
                  <span className="rp-mstat-label">{tr("المتبقي")}</span>
                  <span
                    className={`rp-mstat-value ${summary.totalAmount - summary.collected > 0 ? "rp-red" : "rp-green"}`}
                  >
                    {(summary.totalAmount - summary.collected).toLocaleString()}{" "}
                    ₪
                  </span>
                </div>
              </div>
            </div>

            {/* شريط تقدم */}
            {summary.totalAmount > 0 && (
              <div className="rp-progress-wrap">
                <div className="rp-progress-bar">
                  <div
                    className="rp-progress-fill"
                    style={{
                      width: `${Math.min(100, Math.round((summary.collected / summary.totalAmount) * 100))}%`,
                    }}
                  />
                </div>
                <span className="rp-progress-pct">
                  {Math.round((summary.collected / summary.totalAmount) * 100)}
                  {tr("% محصّل")}
                </span>
              </div>
            )}

            {/* الجدول */}
            <div className="rp-table-scroll">
              <table className="rp-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>{tr("اسم العميل")}</th>
                    <th>{tr("المناسبة")}</th>
                    <th>{tr("تاريخ الحجز")}</th>
                    <th>{tr("المبلغ الكلي")}</th>
                    <th>{tr("المدفوع")}</th>
                    <th>{tr("المتبقي")}</th>
                    <th>{tr("حالة الدفع")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((b, i) => {
                    const rem = (b.total || 0) - (b.deposit || 0);
                    const pay = getPayStatus(b);
                    return (
                      <tr
                        key={b.id}
                        className={i % 2 === 0 ? "rp-row-even" : ""}
                      >
                        <td className="rp-td-num">{i + 1}</td>
                        <td>
                          <div className="rp-client-name">{b.name}</div>
                          <div className="rp-client-phone">{b.phone}</div>
                        </td>
                        <td>{b.event ? tr(b.event) : "-"}</td>
                        <td className="rp-td-date">{fmtDate(b.date)}</td>
                        <td className="rp-td-amount">
                          {(b.total || 0).toLocaleString()} ₪
                        </td>
                        <td className="rp-td-paid">
                          {(b.deposit || 0).toLocaleString()} ₪
                        </td>
                        <td className={rem > 0 ? "rp-td-rem" : "rp-td-zero"}>
                          {rem.toLocaleString()} ₪
                        </td>
                        <td>
                          <span className={`rp-pay-badge ${pay.cls}`}>
                            {pay.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} className="rp-tfoot-label">
                      {tr("مجموع")} {monthLabel}
                    </td>
                    <td className="rp-tfoot-amount">
                      {summary.totalAmount.toLocaleString()} ₪
                    </td>
                    <td className="rp-tfoot-paid">
                      {summary.collected.toLocaleString()} ₪
                    </td>
                    <td
                      className={`rp-tfoot-rem ${summary.totalAmount - summary.collected > 0 ? "rp-red" : "rp-green"}`}
                    >
                      {(
                        summary.totalAmount - summary.collected
                      ).toLocaleString()}{" "}
                      ₪
                    </td>
                    <td className="rp-tfoot-count">
                      {rows.length} {tr("حجز")}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        ))}

        {/* ── ملخص سنوي ── */}
        {grouped.length > 1 && (
          <div className="rp-annual-summary">
            <div className="rp-annual-title">
              {tr("الملخص السنوي —")} {selectedYear}
            </div>
            <div className="rp-annual-grid">
              <div className="rp-annual-item">
                <div className="rp-annual-val">{overview.total}</div>
                <div className="rp-annual-lbl">{tr("إجمالي الحجوزات")}</div>
              </div>
              <div className="rp-annual-item">
                <div className="rp-annual-val">
                  {overview.totalRev.toLocaleString()} ₪
                </div>
                <div className="rp-annual-lbl">{tr("إجمالي الإيرادات")}</div>
              </div>
              <div className="rp-annual-item">
                <div className="rp-annual-val rp-green">
                  {overview.collected.toLocaleString()} ₪
                </div>
                <div className="rp-annual-lbl">{tr("المبلغ المحصّل")}</div>
              </div>
              <div className="rp-annual-item">
                <div
                  className={`rp-annual-val ${overview.remaining > 0 ? "rp-red" : "rp-green"}`}
                >
                  {overview.remaining.toLocaleString()} ₪
                </div>
                <div className="rp-annual-lbl">{tr("المتبقي")}</div>
              </div>
              <div className="rp-annual-item">
                <div className="rp-annual-val">{overview.fullPaid}</div>
                <div className="rp-annual-lbl">{tr("مكتمل الدفع")}</div>
              </div>
              <div className="rp-annual-item">
                <div className="rp-annual-val">
                  {overview.total > 0
                    ? Math.round((overview.collected / overview.totalRev) * 100)
                    : 0}
                  %
                </div>
                <div className="rp-annual-lbl">{tr("نسبة التحصيل")}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
