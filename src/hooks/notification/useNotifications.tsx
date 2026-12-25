"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store/auth/authStore";

export type Notice = {
  id: string; title: string; message: string; type: string; createdAt: string;
  isRead: boolean; href: string | null;
};
type Inbox = { items: Notice[]; unread: number; more: boolean };

export function useInbox(page = 0) {
  const userId = useAuthStore(s => s.user?.id);
  const active = useAuthStore(s => !!s.accessToken);
  return useQuery({
    queryKey: ["notifications", userId, page],
    queryFn: async ({ signal }) => (await eventApi.get<Inbox>("/notifications/inbox", { params: { page }, signal })).data,
    enabled: !!userId && active, gcTime: 0, staleTime: 10000, refetchInterval: 20000, retry: false,
  });
}

// One listener per signed-in layout. Polling also covers scheduled notices and reconnects.
export function useNotifications() {
  const client = useQueryClient();
  const userId = useAuthStore(s => s.user?.id);
  const token = useAuthStore(s => s.accessToken);
  const inbox = useInbox();
  const latest = useRef<{ userId: string; id?: string } | null>(null);
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL;
    if (!userId || !token || !url) return;
    const socket = io(url, { auth: { token }, transports: ["websocket"] });
    const refresh = () => void client.invalidateQueries({ queryKey: ["notifications", userId] });
    socket.on("notification:new", refresh);
    socket.on("notification:updated", refresh);
    return () => { socket.disconnect(); };
  }, [client, userId, token]);
  useEffect(() => {
    if (!userId || !token) { latest.current = null; return; }
    if (!inbox.data) return;
    const first = inbox.data.items[0];
    const previous = latest.current;
    latest.current = { userId, id: first?.id };
    if (first && !first.isRead && previous?.userId === userId && previous.id !== first.id) {
      toast(first.title, { id: first.id, action: { label: "Ver avisos", onClick: () => window.location.assign("/notifications") } });
    }
  }, [inbox.data, userId, token]);
  return token ? inbox.data?.unread ?? 0 : 0;
}
