'use client';

import { useInterestStore } from "@/store";
import { ThumbsUp } from "lucide-react";
import { Event } from "@/interfaces";
import { cn } from "@/lib/utils";
import { useRequireAuth, useToggleInterest } from "@/hooks";
import { Button } from "@/components/ui/button";

interface Props {
  event: Pick<Event, "id" | "slug" | "isInterested"> & { user: Pick<Event["user"], "name" | "lastName" | "avatar"> };
  className?: string;
  iconOnly?: boolean;
}

export const InterestedButton = ({ event, className, iconOnly = false }: Props) => {
  const { requireAuth } = useRequireAuth();
  const { mutate: toggleInterest } = useToggleInterest();
  const localInterest = useInterestStore((state) => state.interestOverrides[event.id]);
  const { setLocalInterest } = useInterestStore();
  const isInterested = localInterest ?? event.isInterested;

  const handleClick = () => {
    const previousValue = isInterested;
    const nextValue = !isInterested;

    requireAuth(
      async () => {
        setLocalInterest(event.id, nextValue);
        toggleInterest(event.id, {
          onError: () => {
            setLocalInterest(event.id, previousValue);
          },
        });
      },
      {
        event,
        action: "INTEREST",
        redirectTo: `/p/${event.slug}`,
      });
  };

  return (
    <Button
      type="button"
      aria-label={iconOnly ? (isInterested ? "Interesado" : "Me interesa") : undefined}
      aria-pressed={isInterested}
      onClick={handleClick}
      className={cn(
        "h-11 rounded-full bg-white hover:bg-muted",
        isInterested
          ? "border border-black text-[var(--brand-accent)] hover:text-[var(--brand-accent)]"
          : "border-black/10",
        iconOnly && "size-11 p-0 border-white/20 bg-black/75 text-white hover:border-[var(--brand-accent)] hover:bg-black! hover:text-[var(--brand-accent)]! aria-pressed:border-[var(--brand-accent)] aria-pressed:bg-black! aria-pressed:text-[var(--brand-accent)]!",
        className,
      )}
      variant={isInterested ? "secondary" : "outline"}
    >
      <ThumbsUp
        className={cn("h-4 w-4", isInterested && "fill-current")}
      />
      {!iconOnly && <span>{isInterested ? "Interesado" : "Me interesa"}</span>}
    </Button>
  )
}
