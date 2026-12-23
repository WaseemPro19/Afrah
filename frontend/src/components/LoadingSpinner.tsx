// مؤشر تحميل موحّد للمشروع، بأحجام وأشكال مختلفة حسب مكان استخدامه
import { usePrefs } from "../prefs/PrefsContext";

export type SpinnerSize = "sm" | "md" | "lg";
export type SpinnerVariant = "inline" | "block" | "page";

interface Props {
  // حجم دوّار التحميل، حسب مكان استخدامه
  size?: SpinnerSize;
  // مكان ظهور دوّار التحميل
  variant?: SpinnerVariant;
  // نص مخصص لمساعدة قارئ الشاشة
  label?: string;
  className?: string;
}

const DEFAULT_SIZE: Record<SpinnerVariant, SpinnerSize> = {
  inline: "sm",
  block: "md",
  page: "lg",
};

export default function LoadingSpinner({
  size,
  variant = "block",
  label,
  className = "",
}: Props) {
  const { t } = usePrefs();
  const text = label ?? t("loading");
  const ring = (
    <span
      className={`hb-spinner hb-spinner--${size ?? DEFAULT_SIZE[variant]}`}
      aria-hidden="true"
    />
  );
  if (variant === "inline") {
    return (
      <span
        role="status"
        aria-label={text}
        data-testid="spinner"
        className={`hb-spin-inline ${className}`.trim()}
      >
        {ring}
      </span>
    );
  }
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={text}
      data-testid="spinner"
      className={`hb-spin-wrap hb-spin-wrap--${variant} ${className}`.trim()}
    >
      {ring}
    </div>
  );
}
