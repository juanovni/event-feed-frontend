export interface SocialCardEvent {
  slug: string;
  title: string;
  location: string;
  venue?: string | null;
  city?: string | null;
  eventDate: string;
  mediaUrl: string;
  mediaType: "image" | "video";
}

export type AttendanceCardFormat = "story" | "post";
export const attendanceCardSizes = {
  story: { width: 1080, height: 1920 },
  post: { width: 1080, height: 1350 },
} as const;
const lime = "#e5ff00";
const dateFormat = new Intl.DateTimeFormat("es-EC", {
  day: "numeric", month: "short", timeZone: "America/Guayaquil",
});
const timeFormat = new Intl.DateTimeFormat("es-EC", {
  hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Guayaquil",
});

function loadCover(event: SocialCardEvent) {
  return new Promise<HTMLImageElement | undefined>(resolve => {
    if (event.mediaType !== "image" || !event.mediaUrl) return resolve(undefined);
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = setTimeout(() => resolve(undefined), 4000);
    const finish = (value?: HTMLImageElement) => {
      clearTimeout(timer);
      resolve(value);
    };
    image.onload = () => finish(image);
    image.onerror = () => finish();
    image.src = event.mediaUrl;
  });
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(`${chars.join("")}…`).width > maxWidth) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

export async function createAttendanceCard(event: SocialCardEvent, format: AttendanceCardFormat = "story") {
  const size = attendanceCardSizes[format];
  const footerOffset = size.height - attendanceCardSizes.story.height;
  const canvas = document.createElement("canvas");
  Object.assign(canvas, size);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo generar la tarjeta.");
  ctx.fillStyle = "#0b0b0b";
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.textAlign = "center";

  ctx.fillStyle = lime;
  ctx.font = "bold 34px system-ui";
  ctx.fillText("ASISTENCIA CONFIRMADA", 540, 105);
  ctx.fillStyle = "#fff";
  ctx.font = "900 70px system-ui";
  ctx.fillText("¡YO YA TENGO MI TICKET!", 540, 197, 968);

  const cover = await loadCover(event);
  const art = { x: 48, y: 250, width: 984, height: 1190 + footerOffset };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(art.x, art.y, art.width, art.height, 44);
  ctx.clip();
  if (cover?.naturalWidth && cover.naturalHeight) {
    const scale = Math.max(art.width / cover.naturalWidth, art.height / cover.naturalHeight);
    const width = cover.naturalWidth * scale;
    const height = cover.naturalHeight * scale;
    ctx.drawImage(cover, art.x + (art.width - width) / 2, art.y + (art.height - height) / 2, width, height);
  } else {
    const gradient = ctx.createLinearGradient(art.x, art.y, art.x + art.width, art.y + art.height);
    gradient.addColorStop(0, "#272a10");
    gradient.addColorStop(1, "#151515");
    ctx.fillStyle = gradient;
    ctx.fillRect(art.x, art.y, art.width, art.height);
    ctx.fillStyle = lime;
    ctx.font = "900 92px system-ui";
    ctx.fillText("TheNextTicket", 540, art.y + art.height / 2, 850);
  }
  ctx.restore();

  ctx.fillStyle = "#fff";
  ctx.font = "800 56px system-ui";
  ctx.fillText(fitText(ctx, event.title, 980), 540, 1545 + footerOffset);
  const date = new Date(event.eventDate);
  const place = [event.venue, event.city].filter(Boolean).join(", ") || event.location;
  ctx.fillStyle = "#d4d4d4";
  ctx.font = "500 35px system-ui";
  const details = [Number.isNaN(date.getTime()) ? "" : `${dateFormat.format(date)} · ${timeFormat.format(date)}`, place]
    .filter(Boolean).join(" · ");
  ctx.fillText(fitText(ctx, details, 980), 540, 1623 + footerOffset);

  ctx.fillStyle = lime;
  ctx.beginPath();
  ctx.roundRect(48, 1700 + footerOffset, 984, 118, 28);
  ctx.fill();
  ctx.fillStyle = "#000";
  ctx.font = "900 42px system-ui";
  ctx.fillText("¿Y TÚ, YA TIENES EL TUYO?", 540, 1774 + footerOffset, 930);
  ctx.fillStyle = "#fff";
  ctx.font = "500 31px system-ui";
  ctx.fillText("thenextticket.com", 540, 1874 + footerOffset);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No se pudo exportar la tarjeta.")), "image/png");
  });
}
