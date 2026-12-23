// صفحة الإدارة وفيها إدارة العملاء وأنواع المناسبات وأسعار الأيام وإغلاقها ومعالجة عدة حجوزات مع بعض
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { api, errMsg } from "../api/client";
import type { ApiBooking } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import Pagination from "../components/Pagination";
import { usePrefs } from "../prefs/PrefsContext";
import "../styles/AdminDashboard.css";
import "../styles/Extras.css";

type Tab = "customers" | "events" | "prices" | "bulk";
interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { t } = usePrefs();
  return (
    <div className="ad-overlay" onClick={onClose}>
      <div className="ad-modal" onClick={(e) => e.stopPropagation()}>
        <div className="ad-modal-header">
          <span>{title}</span>
          <button
            className="ad-modal-close"
            onClick={onClose}
            aria-label={t("close")}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// تبويب العملاء
interface Customer {
  id: number;
  fullName: string;
  phone: string;
  _count: { bookings: number };
}

function CustomersTab({ isAdmin }: { isAdmin: boolean }) {
  const { t } = usePrefs();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<{
    id?: number;
    fullName: string;
    phone: string;
  } | null>(null);
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["customers", search, page],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await api.get<Paged<Customer>>("/customers", {
          params: { search: search || undefined, page, pageSize: 10 },
        })
      ).data,
  });
  const save = useMutation({
    mutationFn: async (f: NonNullable<typeof form>) => {
      const body = { fullName: f.fullName, phone: f.phone };
      if (f.id) await api.patch(`/customers/${f.id}`, body);
      else await api.post("/customers", body);
    },
    onSuccess: async () => {
      setForm(null);
      setError("");
      await qc.invalidateQueries({ queryKey: ["customers"] });
    },
    onError: (e) => setError(errMsg(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/customers/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["customers"] }),
    onError: (e) => alert(errMsg(e)),
  });
  return (
    <>
      <div className="ex-card">
        <div className="ex-row" style={{ alignItems: "center" }}>
          <input
            className="ex-input"
            placeholder={t("search")}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <button
            className="ad-btn-primary"
            style={{ flex: "0 0 auto" }}
            onClick={() => {
              setForm({ fullName: "", phone: "" });
              setError("");
            }}
          >
            {t("addCustomer")}
          </button>
        </div>
      </div>
      <div className="ex-card ex-table-wrap">
        <table className="ex-table">
          <thead>
            <tr>
              <th>{t("name")}</th>
              <th>{t("phone")}</th>
              <th>{t("bookingsCount")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data?.items.map((c) => (
              <tr key={c.id}>
                <td>{c.fullName}</td>
                <td dir="ltr" style={{ textAlign: "start" }}>
                  {c.phone}
                </td>
                <td>{c._count.bookings}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  <button
                    className="ad-btn-ghost"
                    onClick={() => {
                      setForm({
                        id: c.id,
                        fullName: c.fullName,
                        phone: c.phone,
                      });
                      setError("");
                    }}
                  >
                    {t("edit")}
                  </button>{" "}
                  {isAdmin && (
                    <button
                      className="ad-btn-ghost"
                      style={{ color: "var(--dk-tx-a32d2d, #A32D2D)" }}
                      onClick={() => {
                        if (window.confirm(t("confirmDeleteItem")))
                          del.mutate(c.id);
                      }}
                    >
                      {t("delete")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {list.data && list.data.items.length === 0 && (
              <tr>
                <td colSpan={4} style={{ textAlign: "center", color: "#aaa" }}>
                  {t("noData")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {list.data && (
          <Pagination
            page={page}
            pageSize={list.data.pageSize}
            total={list.data.total}
            onPage={setPage}
          />
        )}
      </div>
      {form && (
        <Modal
          title={form.id ? t("editCustomer") : t("addCustomer")}
          onClose={() => setForm(null)}
        >
          {error && <div className="ex-err">{error}</div>}
          <div className="ex-field">
            <label className="ex-label">{t("name")}</label>
            <input
              className="ex-input"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="ex-field">
            <label className="ex-label">{t("phone")}</label>
            <input
              className="ex-input"
              dir="ltr"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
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
        </Modal>
      )}
    </>
  );
}

// تبويب أنواع المناسبات
interface EventType {
  id: number;
  name: string;
  active: boolean;
}

function EventTypesTab({ isAdmin }: { isAdmin: boolean }) {
  const { t } = usePrefs();
  const qc = useQueryClient();
  const [form, setForm] = useState<{
    id?: number;
    name: string;
    active: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["event-types"],
    queryFn: async () => (await api.get<EventType[]>("/event-types")).data,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["event-types"] });
  const save = useMutation({
    mutationFn: async (f: NonNullable<typeof form>) => {
      if (!f.name.trim()) throw new Error(t("requiredName"));
      const body = { name: f.name.trim(), active: f.active };
      if (f.id) await api.patch(`/event-types/${f.id}`, body);
      else await api.post("/event-types", body);
    },
    onSuccess: async () => {
      setForm(null);
      setError("");
      await refresh();
    },
    onError: (e) =>
      setError(
        e instanceof Error && !("response" in e) ? e.message : errMsg(e),
      ),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/event-types/${id}`),
    onSuccess: refresh,
    onError: (e) => alert(errMsg(e)),
  });
  return (
    <>
      <div className="ex-card ex-table-wrap">
        {isAdmin && (
          <div style={{ marginBottom: 12 }}>
            <button
              className="ad-btn-primary"
              onClick={() => {
                setForm({ name: "", active: true });
                setError("");
              }}
            >
              {t("addEventType")}
            </button>
          </div>
        )}
        <table className="ex-table">
          <thead>
            <tr>
              <th>{t("eventName")}</th>
              <th>{t("status")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data?.map((e) => (
              <tr key={e.id}>
                <td>{e.name}</td>
                <td>
                  <span className={`ex-badge ${e.active ? "green" : ""}`}>
                    {e.active ? t("active") : t("inactive")}
                  </span>
                </td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {isAdmin ? (
                    <>
                      <button
                        className="ad-btn-ghost"
                        onClick={() => {
                          setForm({ id: e.id, name: e.name, active: e.active });
                          setError("");
                        }}
                      >
                        {t("edit")}
                      </button>{" "}
                      <button
                        className="ad-btn-ghost"
                        style={{ color: "var(--dk-tx-a32d2d, #A32D2D)" }}
                        onClick={() => {
                          if (window.confirm(t("confirmDeleteItem")))
                            del.mutate(e.id);
                        }}
                      >
                        {t("delete")}
                      </button>
                    </>
                  ) : (
                    <small style={{ color: "#aaa" }}>{t("adminOnly")}</small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {form && (
        <Modal
          title={form.id ? t("editEventType") : t("addEventType")}
          onClose={() => setForm(null)}
        >
          {error && <div className="ex-err">{error}</div>}
          <div className="ex-field">
            <label className="ex-label">{t("eventName")}</label>
            <input
              className="ex-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <label className="ex-switch">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            {t("active")}
          </label>
          <div className="ad-modal-actions">
            <button
              className="ad-modal-save"
              disabled={save.isPending}
              onClick={() => save.mutate(form)}
            >
              {t("save")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

// تبويب أسعار الأيام وإغلاقها
interface DayRow {
  date: string;
  blocked: boolean;
  price: number | null;
  reason: string | null;
}

function PricesTab({ isAdmin }: { isAdmin: boolean }) {
  const { t } = usePrefs();
  const qc = useQueryClient();
  const today = new Date();
  const [from, setFrom] = useState(iso(today));
  const [to, setTo] = useState(
    iso(new Date(today.getFullYear(), today.getMonth() + 12, 0)),
  );
  const [day, setDay] = useState("");
  const [price, setPrice] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const list = useQuery({
    queryKey: ["availability", from, to],
    queryFn: async () =>
      (await api.get<DayRow[]>("/availability", { params: { from, to } })).data,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["availability"] });
  const setP = useMutation({
    mutationFn: (v: { date: string; price: number | null }) =>
      api.put("/availability/price", v),
    onSuccess: async () => {
      setMsg(t("savedOk"));
      setError("");
      await refresh();
    },
    onError: (e) => {
      setMsg("");
      setError(errMsg(e));
    },
  });
  const unblock = useMutation({
    mutationFn: (date: string) =>
      api.put("/availability/block-bulk", { dates: [date], blocked: false }),
    onSuccess: refresh,
    onError: (e) => alert(errMsg(e)),
  });
  return (
    <>
      {isAdmin && (
        <div className="ex-card">
          <h3>{t("setPriceTitle")}</h3>
          {error && <div className="ex-err">{error}</div>}
          <div className="ex-row" style={{ alignItems: "end" }}>
            <div>
              <label className="ex-label">{t("dateCol")}</label>
              <input
                type="date"
                className="ex-input"
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </div>
            <div>
              <label className="ex-label">{t("priceLabel")}</label>
              <input
                type="number"
                min={0}
                className="ex-input"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <button
              className="ad-btn-primary"
              style={{ flex: "0 0 auto" }}
              disabled={!day || price === "" || setP.isPending}
              onClick={() => setP.mutate({ date: day, price: Number(price) })}
            >
              {t("save")}
            </button>
            <button
              className="ad-btn-ghost"
              style={{ flex: "0 0 auto" }}
              disabled={!day || setP.isPending}
              onClick={() => setP.mutate({ date: day, price: null })}
            >
              {t("clearPrice")}
            </button>
          </div>
          <small style={{ color: "#888" }}>{t("basePriceHint")}</small>{" "}
          {msg && <span className="ex-ok">{msg}</span>}
        </div>
      )}
      <div className="ex-card ex-table-wrap">
        <div className="ex-row" style={{ marginBottom: 12 }}>
          <div>
            <label className="ex-label">{t("fromDate")}</label>
            <input
              type="date"
              className="ex-input"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </div>
          <div>
            <label className="ex-label">{t("toDate")}</label>
            <input
              type="date"
              className="ex-input"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </div>
        </div>
        <table className="ex-table">
          <thead>
            <tr>
              <th>{t("dateCol")}</th>
              <th>{t("specialPrice")}</th>
              <th>{t("status")}</th>
              <th>{t("reason")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.data?.map((r) => (
              <tr key={r.date}>
                <td dir="ltr" style={{ textAlign: "start" }}>
                  {r.date}
                </td>
                <td>
                  {r.price == null ? "—" : `${r.price.toLocaleString()} ₪`}
                </td>
                <td>
                  <span className={`ex-badge ${r.blocked ? "red" : "green"}`}>
                    {r.blocked ? t("blocked") : t("open")}
                  </span>
                </td>
                <td>{r.reason ?? ""}</td>
                <td>
                  {r.blocked && (
                    <button
                      className="ad-btn-ghost"
                      onClick={() => unblock.mutate(r.date)}
                    >
                      {t("unblock")}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {list.data && list.data.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", color: "#aaa" }}>
                  {t("noSpecialDays")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

// تبويب المعالجة الجماعية للحجوزات
type BulkAction = "accept" | "reject" | "complete";
interface BulkResult {
  results: { id: number; ok: boolean; error?: string }[];
  succeeded: number;
  failed: number;
}

function BulkTab() {
  const { t } = usePrefs();
  const qc = useQueryClient();
  const [status, setStatus] = useState<"PENDING" | "CONFIRMED">("PENDING");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const [action, setAction] = useState<BulkAction>("accept");
  const [out, setOut] = useState<BulkResult | null>(null);
  const list = useQuery({
    queryKey: ["bulk-list", status, search, page],
    placeholderData: keepPreviousData,
    queryFn: async () =>
      (
        await api.get<Paged<ApiBooking>>("/bookings", {
          params: {
            status,
            search: search || undefined,
            page,
            pageSize: 10,
            sort: "eventDate",
            order: "asc",
          },
        })
      ).data,
  });
  const run = useMutation({
    mutationFn: async () =>
      (await api.post<BulkResult>("/bookings/bulk", { ids: [...sel], action }))
        .data,
    onSuccess: async (r) => {
      setOut(r);
      setSel(new Set());
      await qc.invalidateQueries();
    },
    onError: (e) => alert(errMsg(e)),
  });
  const rows = list.data?.items ?? [];
  const allOnPage = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const toggle = (id: number) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const changeStatus = (s: "PENDING" | "CONFIRMED") => {
    setStatus(s);
    setPage(1);
    setSel(new Set());
    setAction(s === "PENDING" ? "accept" : "complete");
  };
  const actions: BulkAction[] =
    status === "PENDING" ? ["accept", "reject"] : ["complete"];
  const label = (a: BulkAction) =>
    t(
      a === "accept"
        ? "bulkAccept"
        : a === "reject"
          ? "bulkReject"
          : "bulkComplete",
    );
  return (
    <>
      <div className="ex-card">
        <h3>{t("bulkTitle")}</h3>
        <div className="ex-row" style={{ alignItems: "end" }}>
          <div>
            <label className="ex-label">{t("statusFilter")}</label>
            <select
              className="ex-select"
              value={status}
              onChange={(e) =>
                changeStatus(e.target.value as "PENDING" | "CONFIRMED")
              }
            >
              <option value="PENDING">{t("PENDING")}</option>
              <option value="CONFIRMED">{t("CONFIRMED")}</option>
            </select>
          </div>
          <div>
            <label className="ex-label">{t("search")}</label>
            <input
              className="ex-input"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="ex-label">{t("action")}</label>
            <select
              className="ex-select"
              value={action}
              onChange={(e) => setAction(e.target.value as BulkAction)}
            >
              {actions.map((a) => (
                <option key={a} value={a}>
                  {label(a)}
                </option>
              ))}
            </select>
          </div>
          <button
            className="ad-btn-primary"
            style={{ flex: "0 0 auto" }}
            disabled={run.isPending}
            onClick={() => {
              if (sel.size === 0) return alert(t("nothingSelected"));
              if (window.confirm(`${t("confirmBulk")} (${sel.size})`))
                run.mutate();
            }}
          >
            {t("runBulk")} ({sel.size})
          </button>
        </div>
      </div>
      <div className="ex-card ex-table-wrap">
        <table className="ex-table">
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label={t("selectAllPage")}
                  checked={allOnPage}
                  onChange={() =>
                    setSel((s) => {
                      const n = new Set(s);
                      rows.forEach((r) =>
                        allOnPage ? n.delete(r.id) : n.add(r.id),
                      );
                      return n;
                    })
                  }
                />
              </th>
              <th>{t("customer")}</th>
              <th>{t("dateCol")}</th>
              <th>{t("event")}</th>
              <th>{t("total")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td>
                  <input
                    type="checkbox"
                    checked={sel.has(b.id)}
                    onChange={() => toggle(b.id)}
                    aria-label={`#${b.id}`}
                  />
                </td>
                <td>
                  {b.name}
                  <br />
                  <small dir="ltr" style={{ color: "#888" }}>
                    {b.phone}
                  </small>
                </td>
                <td dir="ltr" style={{ textAlign: "start" }}>
                  {b.date}
                </td>
                <td>{b.event}</td>
                <td>{b.total.toLocaleString()} ₪</td>
              </tr>
            ))}
            {list.data && rows.length === 0 && (
              <tr>
                <td colSpan={5} style={{ textAlign: "center", color: "#aaa" }}>
                  {t("noData")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {list.data && (
          <Pagination
            page={page}
            pageSize={list.data.pageSize}
            total={list.data.total}
            onPage={setPage}
          />
        )}
      </div>
      {out && (
        <div className="ex-card" data-testid="bulk-results">
          <h3>
            {t("results")}:{" "}
            <span className="ex-ok">
              {out.succeeded} {t("succeeded")}
            </span>{" "}
            ·{" "}
            <span style={{ color: "var(--dk-tx-a32d2d, #A32D2D)" }}>
              {out.failed} {t("failed")}
            </span>
          </h3>
          {out.results
            .filter((r) => !r.ok)
            .map((r) => (
              <div key={r.id} className="ex-err">
                #{r.id}: {r.error}
              </div>
            ))}
        </div>
      )}
    </>
  );
}

export default function ManagePage() {
  const { t } = usePrefs();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("customers");
  const isAdmin = user?.role === "ADMIN";
  const tabs: { key: Tab; label: string }[] = [
    { key: "customers", label: t("tabCustomers") },
    { key: "events", label: t("tabEvents") },
    { key: "prices", label: t("tabPrices") },
    { key: "bulk", label: t("tabBulk") },
  ];
  return (
    <div className="ex-page">
      <div className="ex-inner">
        <div className="ex-header">
          <div className="ex-title">{t("manageTitle")}</div>
          <div className="ex-actions">
            <button className="ad-btn-ghost" onClick={() => navigate("/admin")}>
              {t("back")}
            </button>
          </div>
        </div>
        <div className="ad-tabs">
          {tabs.map((x) => (
            <button
              key={x.key}
              className={`ad-tab${tab === x.key ? " active" : ""}`}
              onClick={() => setTab(x.key)}
            >
              {x.label}
            </button>
          ))}
        </div>
        {tab === "customers" && <CustomersTab isAdmin={isAdmin} />}
        {tab === "events" && <EventTypesTab isAdmin={isAdmin} />}
        {tab === "prices" && <PricesTab isAdmin={isAdmin} />}
        {tab === "bulk" && <BulkTab />}
      </div>
    </div>
  );
}
