"use client";

import { useQuery } from "@tanstack/react-query";
import { eventApi } from "@/api/event.api";
import { useAuthStore } from "@/store";

export function useSmartPayAccess() {
  const { user, logout } = useAuthStore();
  return useQuery({
    queryKey: ["smartpay-access", user?.id],
    enabled: user?.role === "publisher",
    queryFn: async () => (await eventApi.get<{ allowed: boolean }>("/smartpay/availability")).data.allowed,
    retry: false,
    staleTime: 60_000,
  });
}
