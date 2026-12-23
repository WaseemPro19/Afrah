// جرس الإشعارات في الشريط العلوي بعرض عدد الإشعارات غير المقروءة والقائمة عند الضغط
import { LuBell } from 'react-icons/lu';
import { useState } from 'react';
import { usePrefs } from '../prefs/PrefsContext';
import { useNotifications } from '../hooks/useNotifications';
import NotificationList from './NotificationList';

export default function NotificationBell() {
  const { t } = usePrefs();
  const { unread } = useNotifications();
  const [open, setOpen] = useState(false);

  return (
    <div className="ex-bell">
      <button className="ad-btn-ghost ex-bell-btn" onClick={() => setOpen((o) => !o)} aria-label={t('bell')}>
        <LuBell className="hb-ico hb-ico--bell" aria-hidden="true" />{unread > 0 && <span className="ex-bell-count">{unread}</span>}
      </button>
      {open && <div className="ex-bell-panel"><NotificationList /></div>}
    </div>
  );
}
