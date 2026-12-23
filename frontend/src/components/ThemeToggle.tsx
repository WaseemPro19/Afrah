// زر تبديل الوضع الفاتح والداكن وحفظ الاختيار في إعدادات الموقع
import { LuMoon, LuSun } from 'react-icons/lu';
import { usePrefs } from '../prefs/PrefsContext';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme, t } = usePrefs();
  const dark = theme === 'dark';
  const label = dark ? t('switchToLight') : t('switchToDark');
  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      className={`hb-theme-toggle${dark ? ' is-dark' : ''} ${className}`.trim()}
      onClick={toggleTheme}
    >
      <span className="hb-theme-track" aria-hidden="true">
        <LuSun className="hb-theme-ico" />
        <LuMoon className="hb-theme-ico" />
        <span className="hb-theme-knob">{dark ? <LuMoon /> : <LuSun />}</span>
      </span>
    </button>
  );
}
