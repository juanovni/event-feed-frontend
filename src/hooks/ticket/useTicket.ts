import { useAuthStore } from "@/store/auth/authStore";
import { getTicketById } from "@/actions";
import { useQuery } from "@tanstack/react-query";

export const useTicket = (ticketId: string, enabled = true) => {
  const userId = useAuthStore(state => state.user?.id);
  return useQuery({
    gcTime: 0,
    queryKey: ["ticket-by-id", { ticketId, userId }],
    queryFn: () => getTicketById(ticketId),
    enabled: enabled && Boolean(userId),
    staleTime: 1000 * 60 * 15, // 15 minutos
  });
};