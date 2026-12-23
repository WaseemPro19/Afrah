
// أدوات الشريط العلوي، زي جرس الإشعارات وروابط الصفحات حسب صلاحية كل مستخدم
import { useNavigate } from "react-router-dom";
import { LuLayoutGrid, LuUsers } from "react-icons/lu";
import { useAuth } from "../auth/AuthContext";
import { usePrefs } from "../prefs/PrefsContext";
import NotificationBell from "./NotificationBell";
import ThemeToggle from "./ThemeToggle";

export default function AdminTools() {
  const { user } = useAuth();
  const { t } = usePrefs();
  const navigate = useNavigate();
  return (
    <>
      <ThemeToggle />
      <NotificationBell />
      <button
        className="ad-btn-ghost"
        onClick={() => navigate("/admin/manage")}
      >
        <LuLayoutGrid className="hb-ico" aria-hidden="true" />
        {t("manage")}
      </button>
      {user?.role === "ADMIN" && (
        <>
          <button
            className="ad-btn-ghost"
            onClick={() => navigate("/admin/users")}
          >
            <LuUsers className="hb-ico" aria-hidden="true" />
            {t("users")}
          </button>
        </>
      )}
    </>
  );
}
