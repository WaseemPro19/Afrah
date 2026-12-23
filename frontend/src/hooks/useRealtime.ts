// الاتصال بالخادم واستقبال التغييرات الجديدة في الحجوزات والإشعارات والأيام المتاحة وتحديث البيانات مباشرة
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';

export function useRealtime() {
  const qc = useQueryClient();
  useEffect(() => {
    const url = import.meta.env.VITE_WS_URL ?? window.location.origin;
// بزيد وقت الانتظار بين محاولات الاتصال تدريجياً من ثانيتين إلى 30 ثانية عشان ما نضغط على الخادم إذا توقف
    const socket = io(url, { path: '/socket.io', transports: ['websocket', 'polling'], reconnectionDelay: 2000, reconnectionDelayMax: 30000 });
    const refresh = () => { void qc.invalidateQueries(); };
    socket.on('booking:changed', refresh);
    socket.on('availability:changed', refresh);
    socket.on('notification', () => { void qc.invalidateQueries({ queryKey: ['notifications'] }); });
    return () => { socket.disconnect(); };
  }, [qc]);
}
