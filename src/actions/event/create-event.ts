import { eventApi } from "@/api/event.api";

export const createEvent = async (formData: FormData, revisionId?: string) => {
  const { data } = await eventApi.request({
    method: revisionId ? "PUT" : "POST",
    url: revisionId ? `/events/${encodeURIComponent(revisionId)}/review` : "/events",
    data: formData,
    headers: { "Content-Type": "multipart/form-data" },
  });

  return data;
};
