'use client';

import { useInterestStore } from "@/store";
import { ThumbsUp } from "lucide-react";
import { Event } from "@/interfaces";
import { cn } from "@/lib/utils";
import { useRequireAuth, useToggleInterest } from "@/hooks";
import { Button } from "@/components/ui/button";

interface Props {
  event: Event;
  className?: string;
}

export const InterestedButton = ({ event, className }: Props) => {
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
      aria-pressed={isInterested}
      onClick={handleClick}
      className={cn(
        "h-11 rounded-full bg-white hover:bg-muted",
        isInterested
          ? "border border-black text-[var(--brand-accent)] hover:text-[var(--brand-accent)]"
          : "border-black/10",
        className,
      )}
      variant={isInterested ? "secondary" : "outline"}
    >
      <ThumbsUp
        className={cn("h-4 w-4", isInterested && "fill-current")}
      />
      <span>{isInterested ? "Interesado" : "Me interesa"}</span>
    </Button>
  )
}
