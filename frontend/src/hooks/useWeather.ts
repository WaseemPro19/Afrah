
// بجلب توقعات الطقس ليوم محدد من الخادم
import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export interface Weather {
  available: boolean;
  reason?: 'noLocation' | 'past' | 'tooFar' | 'unavailable';
  date: string;
  tempMax?: number; tempMin?: number; rainProbability?: number | null; windSpeed?: number; weatherCode?: number;
}

// ما بنعيد المحاولة إذا فشل جلب الطقس وما بخلي فشل الطقس يأثر على نموذج الحجز
export function useWeather(date: string | null) {
  return useQuery({
    queryKey: ['weather', date],
    enabled: !!date,
    retry: 0,
    staleTime: 10 * 60_000,
    queryFn: async () => (await api.get<Weather>('/public/weather', { params: { date } })).data,
  });
}
