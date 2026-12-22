'use client';

import { getUserById } from "@/actions";
import { useAuthStore } from "@/store/auth/authStore";
import { useQuery } from "@tanstack/react-query";

export const useUserById = (userId: string) => {
  const viewerId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: ["user-by-id", { userId, viewerId }],
    queryFn: () => getUserById(userId),
    enabled: !!userId && !!viewerId,
    staleTime: 1000 * 60 * 5,
  });
};
