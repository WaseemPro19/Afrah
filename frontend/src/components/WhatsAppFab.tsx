// زر واتساب عائم في صفحات العميل وبستخدم الرقم المحفوظ في إعدادات القاعة 
import { useLocation } from "react-router-dom";
import { FaWhatsapp } from "react-icons/fa";
import { useSettings } from "../hooks/useBookings";
import { tr } from "../prefs/i18n";
import { waLink } from "../utils/whatsapp";

export default function WhatsAppFab() {
  const { pathname } = useLocation();
  const { settings } = useSettings();
  if (pathname.startsWith("/admin")) return null;
  const message =
    `${tr("مرحباً، أريد الاستفسار عن حجز")} ${settings.venueName}`.trim();
  const href = waLink(settings.whatsappPhone, message);
  if (!href) return null;
  const label = tr("تواصل معنا عبر واتساب");
  return (
    <a
      className="hb-wa-fab"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      data-tooltip={label}
      data-testid="wa-fab"
    >
      <span className="hb-wa-wave" />
      <span className="hb-wa-wave hb-wa-wave--delay" />
      <FaWhatsapp className="hb-wa-icon" />
    </a>
  );
}
