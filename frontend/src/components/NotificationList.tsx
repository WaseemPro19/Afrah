// قائمة الإشعارات مع خيار تعليم الكل كمقروء وتظهر في الكمبيوتر والجوال
import { usePrefs } from "../prefs/PrefsContext";
import { useNotifications } from "../hooks/useNotifications";
import LoadingSpinner from "./LoadingSpinner";

export default function NotificationList({
  showHead = true,
}: {
  showHead?: boolean;
}) {
  const { t } = usePrefs();
  const n = useNotifications();
  return (
    <>
      {showHead && (
        <div className="ex-bell-head">
          <span>{t("bell")}</span>
          {n.unread > 0 && (
            <button onClick={n.markAll}>{t("markAllRead")}</button>
          )}
        </div>
      )}
      {n.loading && (
        <LoadingSpinner variant="block" size="sm" className="hb-spin-compact" />
      )}
      {n.error && <div className="ex-note">{t("error")}</div>}
      {!n.loading && !n.error && !n.items.length && (
        <div className="ex-note">{t("noNotifications")}</div>
      )}
      {n.items.map((x) => (
        <div
          key={x._id}
          className={`ex-note${x.read ? "" : " unread"}`}
          onClick={() => !x.read && n.markOne(x._id)}
          style={{ cursor: x.read ? "default" : "pointer" }}
        >
          <b>{x.title}</b>
          <div>{x.body}</div>
          <small>{new Date(x.createdAt).toLocaleString()}</small>
        </div>
      ))}
    </>
  );
}
