// بعرض داشرة داخل الزر أثناء انتظار الخادم، وبمنع الضغط عليه أكثر من مرة
import type { ReactNode } from 'react';
import LoadingSpinner from './LoadingSpinner';

export default function BusyLabel({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <span className="hb-busy">
      {busy && <LoadingSpinner variant="inline" size="sm" />}
      <span className={busy ? 'hb-busy-text' : undefined}>{children}</span>
    </span>
  );
}
