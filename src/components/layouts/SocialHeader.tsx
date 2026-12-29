"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { ArrowRight, Bell, CircleCheck, UserRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { CatalogSearch } from "./CatalogSearch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useInbox, useNotifications } from "@/hooks/notification/useNotifications";
import { useAuthStore } from "@/store/auth/authStore";
import { getLoginHref } from "@/utils/event-login";
import { getSafeRedirectPath } from "@/utils/getSafeRedirectPath";

function Notifications({ signedIn }: { signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const inbox = useInbox();
  const unread = signedIn ? inbox.data?.unread ?? 0 : 0;
  const notices = inbox.data?.items.filter(item => !item.isRead).slice(0, 4);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" size="icon" variant="outline" aria-label={unread ? `Notificaciones, ${unread} sin leer` : "Notificaciones"}
          className="relative size-10 rounded-full border-neutral-800 bg-neutral-950 data-[state=open]:border-[var(--brand-accent)] data-[state=open]:text-[var(--brand-accent)] sm:size-11">
          <Bell className="size-5" aria-hidden />
          {unread > 0 && <span aria-hidden className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[var(--brand-accent)] px-1 text-[10px] leading-4 text-black">{unread > 99 ? "99+" : unread}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={12} collisionPadding={10} aria-label="Notificaciones" data-clarity-mask="true"
        className="social-theme brand-scrollbar max-h-[var(--radix-popover-content-available-height)] w-[min(25rem,calc(100vw-1.25rem))] overflow-y-auto rounded-2xl border-neutral-800 bg-neutral-950 p-0 text-white shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-neutral-800 px-5 py-4">
          <h2 className="text-lg font-bold">Notificaciones</h2>
          {signedIn && (
            <Link href="/notifications" onClick={() => setOpen(false)} className="text-sm font-semibold text-[var(--brand-accent)] hover:underline">
              Historial
            </Link>
          )}
        </div>
        {signedIn && inbox.isError ? (
          <div className="space-y-3 p-6 text-center text-sm">
            <p role="alert">No pudimos cargar tus notificaciones.</p>
            <Button type="button" variant="outline" onClick={() => void inbox.refetch()}>Reintentar</Button>
          </div>
        ) : signedIn && inbox.isPending ? <p role="status" className="p-6 text-center text-sm">Cargando notificaciones…</p>
          : unread ? (
            <div className="divide-y divide-neutral-800">
              {notices?.map(item => (
                <Link key={item.id} href={getSafeRedirectPath(item.href, "/notifications")} onClick={() => setOpen(false)}
                  className="block px-5 py-3 text-sm hover:bg-white/5 focus-visible:outline-offset-[-3px]">
                  <strong>{item.title}</strong>
                  <p className="mt-1 line-clamp-2 break-words text-neutral-400">{item.message}</p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <span className="mb-3 grid size-12 place-items-center rounded-full border border-neutral-800 bg-neutral-900">
                <CircleCheck className="size-5 text-[var(--brand-accent)]" aria-hidden />
              </span>
              <strong className="text-sm">Todo al día</strong>
              <p className="mt-1 text-sm leading-5 text-neutral-400">Aquí aparecerán cambios de fecha, nuevos eventos y alertas de tus favoritos.</p>
            </div>
          )}
        <Link href={signedIn ? "/notifications" : getLoginHref("/notifications")} onClick={() => setOpen(false)}
          className="flex items-center justify-center gap-2 border-t border-neutral-800 p-4 text-sm font-semibold text-[var(--brand-accent)] hover:underline">
          Ver todas las notificaciones <ArrowRight aria-hidden className="size-4" />
        </Link>
      </PopoverContent>
    </Popover>
  );
}

export function SocialHeader() {
  useNotifications();
  const pathname = usePathname();
  const user = useAuthStore(state => state.accessToken ? state.user : null);
  const name = user?.name?.trim() || user?.username || "";
  const parts = name.split(/\s+/);
  const initials = (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toLocaleUpperCase("es");
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-900 bg-black/95 pt-[env(safe-area-inset-top)] backdrop-blur lg:ml-64">
      <div className="social-header-row flex h-[4.5rem] items-center justify-between gap-2 pl-2 pr-16 sm:gap-5 sm:pl-6 lg:h-20 lg:px-6">
        <Link href="/" aria-label="TheNextTicket, inicio"
          className="grid size-11 shrink-0 place-items-center rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--brand-accent)] sm:w-14 lg:hidden">
          <Image src="/images/logo/thenextticket-icon.png" width={866} height={470} alt="" sizes="(min-width: 640px) 56px, 44px" className="h-auto w-full" />
        </Link>
        <Suspense fallback={<div className="h-11 max-w-xl flex-1 rounded-full bg-neutral-950" />}>
          <CatalogSearch key={pathname} />
        </Suspense>
        <div className="flex w-10 shrink-0 items-center justify-end gap-2 sm:w-11 sm:gap-3 lg:w-auto">
          <Notifications key={pathname} signedIn={!!user} />
          <Button asChild variant="outline" size="icon" className="hidden size-11 rounded-full border-neutral-800 bg-neutral-950 lg:inline-flex">
            <Link href={user ? `/profile/${user.id}` : getLoginHref("/profile")} aria-label={user ? "Ver mi perfil" : "Iniciar sesión"}>
              <Avatar className="size-full">
                {user?.avatar && <AvatarImage src={user.avatar} alt="" className="object-cover" />}
                <AvatarFallback className="bg-neutral-950 font-bold text-[var(--brand-accent)]">{initials || <UserRound className="size-5" />}</AvatarFallback>
              </Avatar>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
