// بلفّ جزء من الصفحة، وبعرض تحميل أو رسالة خطأ لحد ما تظهر البيانات.
import type { ReactNode } from "react";
import LoadError from "./LoadError";
import LoadingSpinner from "./LoadingSpinner";

interface Props {
// أول تحميل ولسه ما ظهرت البيانات.
  loading: boolean;
// إذا بنحمّل البيانات من جديد، بنخفّف ظهور البيانات القديمة وبنظهر دوّار التحميل فوقها.
  fetching?: boolean;
  error?: unknown;
  onRetry?: () => void;
  children: ReactNode;
}

export default function LoadingRegion({
  loading,
  fetching = false,
  error,
  onRetry,
  children,
}: Props) {
  if (loading) return <LoadingSpinner variant="block" />;
  if (error) return <LoadError error={error} onRetry={onRetry} />;
  return (
    <div
      className={`hb-region${fetching ? " is-fetching" : ""}`}
      aria-busy={fetching}
    >
      <div className="hb-region-content">{children}</div>
      {fetching && (
        <div className="hb-region-overlay">
          <LoadingSpinner variant="inline" size="md" />
        </div>
      )}
    </div>
  );
}
