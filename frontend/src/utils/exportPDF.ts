//هنا بنعمل  تصدير تقرير الحجوزات بصيغة بي دي اف عن طريق نافذة الطباعة مع دعم اللغة العربية بدون الحاجة لمكتبات خطوط 
import { tr, dateLocale } from "../prefs/i18n";

import type { Booking } from "../api/adapters";

//بنجيب البيانات
interface MonthSummary {
  totalAmount: number;
  collected: number;
  count?: number;
  [k: string]: number | undefined;
}
interface MonthGroup {
  monthLabel: string;
  rows: Booking[];
  summary: MonthSummary;
}

//دالة الووقت
function fmtDate(d?: string | null) {
  if (!d) return "-";

  return new Date(d).toLocaleDateString(dateLocale, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

//  هنا بنعمل حماية التقرير من الأكواد الضارة في الأسماء التي يدخلها المستخدمون 

const esc = (v: unknown): string =>

  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ] as string,
  );

function getPayStatus(b: { total: number; deposit: number }) {
  const rem = (b.total || 0) - (b.deposit || 0);
  if (rem === 0)
    return { label: tr("مدفوع بالكامل"), color: "#1D9E75", bg: "#e8fff7" };
  
  if (b.deposit > 0)
    return { label: tr("دفع جزئي"), color: "#854f0b", bg: "#faeeda" };
  return { label: tr("غير مدفوع"), color: "#a32d2d", bg: "#fcebeb" };
}

const exportPDF = ({
  filtered,
  grouped,
  year,
  venueName: rawVenueName = "",
}: 
{
  filtered: Booking[];
  grouped: MonthGroup[];
  year: number;
  venueName?: string;
}) => {
  const venueName = esc(rawVenueName);
  const totalRev = filtered.reduce((s: number, b) => s + (b.total || 0), 0);
  const collected = filtered.reduce((s: number, b) => s + (b.deposit || 0), 0);
  const remaining = totalRev - collected;
  const today = new Date().toLocaleString(dateLocale);

  // جداول الأشهر
  const monthsTables = grouped
    .map(({ monthLabel, rows, summary }) => {
      if (rows.length === 0) return "";

      const footRem = summary.totalAmount - summary.collected;
      const pct =
        summary.totalAmount > 0
          ? Math.round((summary.collected / summary.totalAmount) * 100)
          : 0;

      const bodyRows = rows
        .map((b: Booking, i: number) => {
          const rem = (b.total || 0) - (b.deposit || 0);
          const pay = getPayStatus(b);
          return `
        <tr>
          <td style="text-align:center;color:#aaa">${i + 1}</td>
          <td>
            <strong>${esc(b.name) || "-"}</strong>
            <br><span style="font-size:11px;color:#888">${esc(b.phone)}</span>
          </td>
          <td>${b.event ? esc(tr(b.event)) : "-"}</td>
          <td style="white-space:nowrap">${fmtDate(b.date)}</td>
          <td style="font-weight:600">${(b.total || 0).toLocaleString()} ₪</td>
          <td style="color:#1D9E75;font-weight:600">${(b.deposit || 0).toLocaleString()} ₪</td>
          <td style="color:${rem > 0 ? "#a32d2d" : "#1D9E75"};font-weight:600">${rem.toLocaleString()} ₪</td>
          <td>
            <span style="
              display:inline-block;background:${pay.bg};color:${pay.color};
              padding:3px 10px;border-radius:12px;font-size:11px;font-weight:700
            ">${pay.label}</span>
          </td>
        </tr>
      `;
        })
        .join("");

      return `
      <!-- ${tr("شهر:")} ${monthLabel} -->
      <div class="month-block">
        <div class="month-header">
          <div class="month-title-wrap">
            <span class="month-name">${monthLabel} ${year}</span>
            <span class="month-badge">${rows.length} ${tr("حجز")}</span>
          </div>


          <div class="month-stats">
            <span>${tr("الإجمالي:")} <strong>${summary.totalAmount.toLocaleString()} ₪</strong></span>
            <span style="color:#90e090">${tr("محصّل:")} <strong>${summary.collected.toLocaleString()} ₪</strong></span>
            <span style="color:#ffccaa">${tr("متبقي:")} <strong>${footRem.toLocaleString()} ₪</strong></span>
          </div>
        </div>

        <div class="progress-wrap">
          <div class="progress-bar">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
          <span class="progress-label">${pct}% ${tr("محصّل")}</span>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width:32px">#</th>
              <th>${tr("اسم العميل")}</th>
              <th>${tr("المناسبة")}</th>
              <th>${tr("تاريخ الحجز")}</th>
              <th>${tr("المبلغ الكلي")}</th>
              <th>${tr("المدفوع")}</th>
              <th>${tr("المتبقي")}</th>
              <th>${tr("حالة الدفع")}</th>
            </tr>
          </thead>
          <tbody>
            ${bodyRows}
            <tr class="total-row">
              <td colspan="4">${tr("مجموع")} ${monthLabel}</td>
              <td>${summary.totalAmount.toLocaleString()} ₪</td>
              <td style="color:#1D9E75">${summary.collected.toLocaleString()} ₪</td>
              <td style="color:${footRem > 0 ? "#a32d2d" : "#1D9E75"}">${footRem.toLocaleString()} ₪</td>
              <td>${rows.length} ${tr("حجز")}</td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
    })
    .join("");

  // الملخص السنوي
  const annualSection =
    grouped.length > 1
      ? `
    <div class="annual-summary">
      <div class="annual-title">${tr("الملخص السنوي")} — ${year}</div>
      <div class="annual-grid">
        <div class="annual-box">
          <div class="annual-num">${filtered.length}</div>
          <div class="annual-lbl">${tr("إجمالي الحجوزات")}</div>
        </div>
        <div class="annual-box">
          <div class="annual-num">${totalRev.toLocaleString()} ₪</div>
          <div class="annual-lbl">${tr("إجمالي الإيرادات")}</div>
        </div>
        <div class="annual-box">
          <div class="annual-num" style="color:#90e090">${collected.toLocaleString()} ₪</div>
          <div class="annual-lbl">${tr("المبلغ المحصّل")}</div>
        </div>
        <div class="annual-box">
          <div class="annual-num" style="color:${remaining > 0 ? "#ffaaaa" : "#90e090"}">${remaining.toLocaleString()} ₪</div>
          <div class="annual-lbl">${tr("المتبقي")}</div>
        </div>
        <div class="annual-box">
          <div class="annual-num">${totalRev > 0 ? Math.round((collected / totalRev) * 100) : 0}%</div>
          <div class="annual-lbl">${tr("نسبة التحصيل")}</div>
        </div>
        <div class="annual-box">
          <div class="annual-num">${grouped.length}</div>
          <div class="annual-lbl">${tr("أشهر نشطة")}</div>
        </div>
      </div>
    </div>
  `
      : "";

  // صفحة الـ HTML كاملة
  const htmlContent = `
    <!DOCTYPE html>
    <html dir="rtl" lang="ar">
    <head>
      <meta charset="UTF-8">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap">
      <title>${tr("تقرير حجوزات")} ${venueName} — ${year}</title>
      <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }

        body {
          font-family: 'Cairo', 'Segoe UI', Tahoma, 'Noto Naskh Arabic', Arial, sans-serif;
          line-height: 1.6;
          direction: rtl;
          padding: 28px 32px;
          color: #1a1a2e;
          font-size: 13px;
          background: #fff;
        }

        /* ── Header ── */
        .header {
          text-align: center;
          margin-bottom: 24px;
          padding-bottom: 16px;
          border-bottom: 2.5px solid #185fa5;
        }
        .header h1 { font-size: 22px; font-weight: 700; color: #185fa5; margin-bottom: 5px; }
        .header p  { font-size: 12px; color: #888; }

        /* ── Stats boxes ── */
        .stats { display: flex; gap: 12px; margin-bottom: 28px; }
        .stat-box {
          flex: 1; border: 1px solid #e0e8f5; border-radius: 10px;
          padding: 14px 12px; text-align: center; background: #f5f8ff;
        }
        .stat-num   { font-size: 22px; font-weight: 700; color: #185fa5; }
        .stat-green { font-size: 22px; font-weight: 700; color: #1D9E75; }
        .stat-red   { font-size: 22px; font-weight: 700; color: #a32d2d; }
        .stat-label { font-size: 11px; color: #888; margin-top: 4px; }

        /* ── Month block ── */
        .month-block { margin-bottom: 32px; }

        .month-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: #185fa5;
          color: #fff;
          padding: 10px 16px;
          border-radius: 10px 10px 0 0;
          flex-wrap: wrap;
          gap: 8px;
        }
        .month-title-wrap { display: flex; align-items: center; gap: 10px; }
        .month-name  { font-size: 15px; font-weight: 700; }
        .month-badge {
          background: rgba(255,255,255,0.2); color: #fff;
          padding: 2px 10px; border-radius: 12px; font-size: 11px; font-weight: 600;
        }
        .month-stats { display: flex; gap: 16px; font-size: 12px; flex-wrap: wrap; }

        /* ── Progress bar ── */
        .progress-wrap {
          display: flex; align-items: center; gap: 10px;
          padding: 8px 14px; background: #f5f8ff;
          border-right: 1px solid #d0dff5; border-left: 1px solid #d0dff5;
        }
        .progress-bar  { flex: 1; height: 7px; background: #dde8f5; border-radius: 4px; overflow: hidden; }
        .progress-fill { height: 100%; background: #1D9E75; border-radius: 4px; }
        .progress-label{ font-size: 11px; color: #1D9E75; font-weight: 700; white-space: nowrap; }

        /* ── Table ── */
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        thead tr { background: #f0f5ff; }
        thead th {
          padding: 9px 12px; text-align: right; font-weight: 700;
          color: #555; border-bottom: 1.5px solid #d0dff5;
          font-size: 11px; text-transform: uppercase; letter-spacing: 0.03em;
        }
        tbody tr:nth-child(even) { background: #fafbff; }
        tbody tr:hover { background: #eef4ff; }
        tbody td { padding: 9px 12px; border-bottom: 1px solid #eef2fa; vertical-align: middle; }
        .total-row td {
          background: #eaf3de !important; color: #27500a;
          font-weight: 700; font-size: 13px;
          border-top: 1.5px solid #b8d8a0;
        }

        /* ── Annual summary ── */
        .annual-summary {
          background: linear-gradient(135deg, #0c447c 0%, #185fa5 100%);
          color: #fff; border-radius: 12px; padding: 20px 24px; margin-top: 8px;
        }
        .annual-title { font-size: 16px; font-weight: 700; text-align: center; margin-bottom: 16px; }
        .annual-grid  { display: flex; gap: 12px; flex-wrap: wrap; }
        .annual-box   {
          flex: 1; min-width: 100px; background: rgba(255,255,255,0.12);
          border-radius: 9px; padding: 12px 8px; text-align: center;
        }
        .annual-num { font-size: 18px; font-weight: 700; margin-bottom: 4px; }
        .annual-lbl { font-size: 10px; opacity: 0.75; }

        /* ── Footer ── */
        .footer {
          margin-top: 28px; text-align: center; font-size: 11px; color: #bbb;
          border-top: 1px solid #eee; padding-top: 12px;
        }

        /* ── Print ── */
        @media print {
          body { padding: 16px; }
          .month-block { page-break-inside: avoid; }
          .annual-summary { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .month-header   { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          thead tr        { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .total-row td   { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>

      <!-- Header -->
      <div class="header">
        <h1>📋 ${tr("تقرير حجوزات")} ${venueName}</h1>
        <p>${tr("السنة:")} ${year} &nbsp;•&nbsp; ${tr("تاريخ الإصدار:")} ${today}</p>
      </div>

      <!-- Stats -->
      <div class="stats">
        <div class="stat-box">
          <div class="stat-num">${filtered.length}</div>
          <div class="stat-label">${tr("إجمالي الحجوزات")}</div>
        </div>
        <div class="stat-box">
          <div class="stat-num">${totalRev.toLocaleString()} ₪</div>
          <div class="stat-label">${tr("إجمالي الإيرادات")}</div>
        </div>
        <div class="stat-box">
          <div class="stat-green">${collected.toLocaleString()} ₪</div>
          <div class="stat-label">${tr("المبلغ المحصّل")}</div>
        </div>
        <div class="stat-box">
          <div class="${remaining > 0 ? "stat-red" : "stat-green"}">${remaining.toLocaleString()} ₪</div>
          <div class="stat-label">${tr("المتبقي")}</div>
        </div>
        <div class="stat-box">
          <div class="stat-num">${totalRev > 0 ? Math.round((collected / totalRev) * 100) : 0}%</div>
          <div class="stat-label">${tr("نسبة التحصيل")}</div>
        </div>
      </div>

      <!-- ${tr("جداول الأشهر")} -->
      ${monthsTables}

      <!-- ${tr("الملخص السنوي")} -->
      ${annualSection}

      <div class="footer">
        ${tr("تم إنشاء التقرير:")} ${today} &nbsp;|&nbsp; ${venueName}
      </div>

    </body>
    </html>
  `;

  const printWindow = window.open("", "_blank", "width=1000,height=750");
  if (!printWindow) {
    alert(tr("اسمح بالنوافذ المنبثقة لتصدير PDF"));
    return;
  }
  printWindow.document.write(htmlContent);
  printWindow.document.close();
  printWindow.focus();
  // نطبع بعد جاهزية خط Cairo (بحد أقصى ثانيتان إن تعذّر تحميله)
  setTimeout(() => {
    const fonts = printWindow.document.fonts;
    if (!fonts?.ready) {
      printWindow.print();
      return;
    }
    void Promise.race([
      fonts.ready,
      new Promise((r) => setTimeout(r, 2000)),
    ]).then(() => printWindow.print());
  }, 600);
};

export default exportPDF;
