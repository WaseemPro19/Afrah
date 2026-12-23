// هاد الصفحة قائمة تنقل لوحة الإدارة على الجوال والتابلت وتظهر بدلاً من الشريط العلوي في الشاشات الصغيرة
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  LuBell,
  LuCalendarPlus,
  LuChartColumn,
  LuLayoutGrid,
  LuLogOut,
  LuMenu,
  LuUsers,
  LuX,
} from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useNotifications } from "../hooks/useNotifications";
import { usePrefs } from "../prefs/PrefsContext";
import { tr } from "../prefs/i18n";
import NotificationList from "./NotificationList";
import ThemeToggle from "./ThemeToggle";

// هان أقل عرض للشاشة بتظهررر عنده شريط التنقل الأفقي 
const DESKTOP_QUERY = "(min-width: 1024px)";

interface ItemProps {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  variant?: "primary" | "danger";
  badge?: number;
  expanded?: boolean;
  testId?: string;
}
function Item({
  icon,
  label,
  onClick,
  variant,
  badge,
  expanded,
  testId,
}: ItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      data-testid={testId}
      onClick={onClick}
      className={`hb-drawer-item${variant ? ` hb-drawer-item--${variant}` : ""}`}
      aria-expanded={expanded}
    >
      <span className="hb-drawer-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="hb-drawer-label">{label}</span>
      {!!badge && <span className="hb-drawer-badge">{badge}</span>}
    </button>
  );
}

export default function AdminMobileNav({
  onNewBooking,
  hallName,
}: {
  onNewBooking: () => void;
  hallName?: string;
}) {
  const { t } = usePrefs();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const notes = useNotifications();
  const [open, setOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setNotesOpen(false);
  }, []);

  // نمنع تمرير الصفحة خلف القائمة وهي مفتوحة
  useEffect(() => {
    if (!open) return;
    document.documentElement.classList.add("hb-no-scroll");
    return () => document.documentElement.classList.remove("hb-no-scroll");
  }, [open]);

  // Esc يغلق القائمة، والتركيز يبقى داخلها ويرجع لزر ☰ عند الإغلاق
  useEffect(() => {
    if (!open) return;
    const burger = burgerRef.current;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const f = panelRef.current.querySelectorAll<HTMLElement>(
        "button:not([disabled])",
      );
      if (!f.length) return;
      const first = f[0],
        last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      burger?.focus({ preventScroll: true });
    };
  }, [open, close]);

  // عند تكبير النافذة لحجم الكمبيوتر نغلق القائمة ونفك قفل التمرير
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const h = () => {
      if (mq.matches) close();
    };
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, [close]);

  const go = (path: string) => {
    close();
    navigate(path);
  };
  const run = (fn: () => void) => {
    close();
    fn();
  };

  const drawer: ReactNode = (
    <div
      className={`hb-drawer-root${open ? " is-open" : ""}`}
      aria-hidden={!open}
      data-testid="drawer-root"
    >
      <div
        className="hb-drawer-overlay"
        onClick={close}
        data-testid="drawer-overlay"
      />
      <div
        className="hb-drawer"
        id="hb-admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={t("menu")}
        ref={panelRef}
        data-testid="drawer"
      >
        <div className="hb-drawer-head">
          <div className="hb-brand-row">
            <img
              className="hb-brand-icon"
              src="/favicon.svg"
              alt="Afrah"
              width="40"
              height="40"
            />
            <div>
              <div className="hb-drawer-title">{tr("لوحة التحكم")}</div>
              {hallName && <div className="hb-drawer-sub">{hallName}</div>}
            </div>
          </div>
          <button
            type="button"
            className="hb-drawer-close"
            onClick={close}
            ref={closeRef}
            aria-label={t("close")}
            data-testid="drawer-close"
          >
            <LuX aria-hidden="true" />
          </button>
        </div>
        <div className="hb-drawer-list" role="menu">
          <Item
            icon={<LuCalendarPlus />}
            label={t("newBooking")}
            variant="primary"
            onClick={() => run(onNewBooking)}
            testId="nav-new"
          />
          <Item
            icon={<LuBell />}
            label={t("bell")}
            badge={notes.unread}
            expanded={notesOpen}
            onClick={() => setNotesOpen((o) => !o)}
            testId="nav-bell"
          />
          {notesOpen && (
            <div className="hb-drawer-notes" data-testid="nav-notes">
              <NotificationList />
            </div>
          )}
          <Item
            icon={<LuLayoutGrid />}
            label={t("manage")}
            onClick={() => go("/admin/manage")}
            testId="nav-manage"
          />
          {user?.role === "ADMIN" && (
            <>
              <Item
                icon={<LuUsers />}
                label={t("users")}
                onClick={() => go("/admin/users")}
                testId="nav-users"
              />
            </>
          )}
          <Item
            icon={<LuChartColumn />}
            label={t("reports")}
            onClick={() => go("/admin/reports")}
            testId="nav-reports"
          />
        </div>
        <div className="hb-drawer-foot">
          <Item
            icon={<LuLogOut />}
            label={t("logout")}
            variant="danger"
            onClick={() =>
              run(() => {
                logout();
                navigate("/admin/login");
              })
            }
            testId="nav-logout"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="hb-nav-mobile">
      <ThemeToggle />
      <button
        type="button"
        ref={burgerRef}
        className="hb-burger"
        onClick={() => setOpen(true)}
        aria-label={t("menu")}
        aria-expanded={open}
        aria-controls="hb-admin-drawer"
        data-testid="burger"
      >
        <LuMenu aria-hidden="true" />
        {notes.unread > 0 && (
          <span className="hb-burger-dot" aria-hidden="true" />
        )}
      </button>
      {createPortal(drawer, document.body)}
    </div>
  );
}
