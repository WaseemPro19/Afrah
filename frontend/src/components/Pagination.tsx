// أزرار التنقل بين الصفحات حسب عدد البيانات وحجم كل صفحة
import { usePrefs } from '../prefs/PrefsContext';

interface Props { page: number; pageSize: number; total: number; onPage: (p: number) => void }

export default function Pagination({ page, pageSize, total, onPage }: Props) {
  const { t } = usePrefs();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <div className="ex-pager" role="navigation" aria-label="التنقل بين الصفحات">
      <span className="ex-pager-info">{from}–{to} {t('of')} {total}</span>
      <div className="ex-pager-btns">
        <button className="ad-btn-ghost" disabled={page <= 1} onClick={() => onPage(1)} aria-label="الصفحة الأولى">«</button>
        <button className="ad-btn-ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>{t('prev')}</button>
        <span className="ex-pager-cur">{page} / {pages}</span>
        <button className="ad-btn-ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>{t('next')}</button>
        <button className="ad-btn-ghost" disabled={page >= pages} onClick={() => onPage(pages)} aria-label="الصفحة الأخيرة">»</button>
      </div>
    </div>
  );
}
