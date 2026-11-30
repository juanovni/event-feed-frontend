import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { createEvent } from "@/actions";
import { AxiosError } from "axios";

export const useCreateEvent = (revisionId?: string) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: FormData) => createEvent(data, revisionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["event-reviews", "mine"] });
      toast.success("Evento enviado a revisión");
    },
    onError: (error: AxiosError<{ message?: string }>) => {
      const msg = error.response?.data?.message || "Ocurrió un error al crear el evento";
      toast(msg);
    },
  });
};
