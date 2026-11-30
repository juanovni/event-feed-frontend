'use client';

import { getEventBySlug } from "@/actions";
import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store";

export const useEventBySlug = (slug: string) => {
  const userId = useAuthStore(state => state.user?.id);
  return useQuery({
    queryKey: ["event-by-slug", { slug, userId }],
    queryFn: () => getEventBySlug(slug),
    staleTime: 1000 * 60 * 15,
    enabled: !!slug,
  });
};
