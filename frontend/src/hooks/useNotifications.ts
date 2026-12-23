// إدارة إشعارات المستخدم من قاعدة البيانات وجلب القائمة وعدد الإشعارات غير المقروءة وتعليمها كمقروءة
// الجرس وقائمة الجوال بستخدموا نفس مفتاح الاستعلام عشان ما تتكرر طلبات جلب الإشعارات
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";

export interface Note {
  _id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
interface Res {
  items: Note[];
  unread: number;
}

export function useNotifications() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["notifications"] });
  const q = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get<Res>("/notifications")).data,
    refetchInterval: 30_000,
    retry: 0,
  });
  const readAll = useMutation({
    mutationFn: () => api.post("/notifications/read-all"),
    onSuccess: refresh,
  });
  const readOne = useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read`),
    onSuccess: refresh,
  });
  return {
    items: q.data?.items ?? [],
    unread: q.data?.unread ?? 0,
    loading: q.isLoading,
    error: q.isError,
    markAll: () => readAll.mutate(),
    markOne: (id: string) => readOne.mutate(id),
  };
}
