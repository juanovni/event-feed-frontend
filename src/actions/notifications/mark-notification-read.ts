import { eventApi } from "@/api/event.api";

export const markNotificationAsRead = async (id: string) =>
  (await eventApi.patch(`/notifications/${encodeURIComponent(id)}/read`)).data;
