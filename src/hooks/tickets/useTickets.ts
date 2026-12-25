import { useAuthStore } from "@/store/auth/authStore";
import { getTickets } from "@/actions";
import { useQuery } from "@tanstack/react-query";

export const useTickets = () => {
  const userId = useAuthStore(state => state.user?.id);
  return useQuery({
    gcTime: 0,
    queryKey: ["tickets", userId],
    enabled: Boolean(userId),
    queryFn: () => getTickets(),
    staleTime: 1000 * 60 * 5, // 5 minutos
  });
};