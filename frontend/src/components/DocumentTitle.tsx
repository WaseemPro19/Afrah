// بغيّر اسم تبويب المتصفح حسب اسم القاعة المحفوظ بالإعدادات.
import { useEffect } from "react";
import { useSettings } from "../hooks/useBookings";

export default function DocumentTitle() {
  const { settings } = useSettings();
  useEffect(() => {
    document.title = settings.venueName
      ? `Afrah – ${settings.venueName}`
      : "Afrah";
  }, [settings.venueName]);
  return null;
}
