import { useQuery } from "@tanstack/react-query";
import { fetchEventImages } from "@/actions";

export const useEventImages = (eventId: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ["event-images", { eventId }],
    queryFn: () => fetchEventImages(eventId),
  });
