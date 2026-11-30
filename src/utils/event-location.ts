export function formatEventPlace({ venue, city, location }: {
  venue?: string | null;
  city?: string | null;
  location: string;
}) {
  return [venue, city].filter(Boolean).join(" · ") || location;
}
