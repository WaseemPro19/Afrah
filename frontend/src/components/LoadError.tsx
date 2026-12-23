// هان بعرض رسالة الخطأ وزر لإعادة المحاولة إذا فشل تحميل البيانات 
import { errMsg } from '../api/client';
import { usePrefs } from '../prefs/PrefsContext';

export default function LoadError({ error, onRetry, variant = 'block' }: { error: unknown; onRetry?: () => void; variant?: 'block' | 'page' }) {
  const { t } = usePrefs();
  return (
    <div className={`hb-load-error hb-load-error--${variant}`} role="alert" data-testid="load-error">
      <div>{errMsg(error)}</div>
      {onRetry && <button type="button" className="ad-btn-ghost" onClick={onRetry}>{t('retry')}</button>}
    </div>
  );
}
