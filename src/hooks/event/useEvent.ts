import { useQuery } from "@tanstack/react-query";
import { getEvents } from "@/actions";
import { useAuthStore } from "@/store";

export const useEvents = (
  isFollowing?: boolean,
  enabled = true
) => {
  const userId = useAuthStore(state => state.user?.id);
  return useQuery({
    queryKey: ["events", { isFollowing, userId }],
    queryFn: () => getEvents(isFollowing),
    enabled: enabled && (!isFollowing || !!userId),
    staleTime: 1000 * 60 * 5, // 5 minutos
  });
};