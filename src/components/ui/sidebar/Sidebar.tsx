'use client';

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getLoginHref } from "@/utils/event-login";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSmartPayAccess } from "@/hooks/useSmartPayAccess";
import { eventApi } from "@/api/event.api";
import {
  Compass,
  ClipboardCheck,
  CalendarDays,
  Headphones,
  House,
  Landmark,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Plus,
  Settings,
  TicketCheckIcon,
  UserRoundCog,
  UserPlus,
  X,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { SidebarItem } from './SidebarItem';
import { AvatarProfile } from '@/components/ui/avatar-profile/AvatarProfile';
import { CreateEventDialog } from '@/components/events/add-event-step/CreateEventDialog';
import { useAuthStore, useEventDialogStore, useEventsStore, useInterestStore } from '@/store';
import Image from "next/image";
import Link from "next/link";
import { toast } from "sonner";

export const Sidebar = () => {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, logout } = useAuthStore();
  const isAdmin = user?.role === "admin";
  const { data: smartPayAllowed } = useSmartPayAccess();
  const { openDialog, isOpen, closeDialog } = useEventDialogStore();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { data: canAccessEvents = false } = useQuery({
    queryKey: ["admission-menu", user?.id],
    queryFn: async () => {
      const [assignments, events] = await Promise.all([
        eventApi.get<unknown[]>("/admission/assignments"),
        eventApi.get<unknown[]>("/admission/managed-events"),
      ]);
      return assignments.data.length > 0 || events.data.length > 0;
    },
    enabled: !!user?.id && !isAdmin,
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
  });
  const { data: promoterAssignments = [] } = useQuery({ queryKey: ["promoter-menu", user?.id], queryFn: async () => { const [assignments, reports] = await Promise.all([eventApi.get<unknown[]>("/promoters/assignments"), eventApi.get<unknown[]>("/promoters/reports/mine")]); return [...assignments.data, ...reports.data]; }, enabled: !!user?.id && !isAdmin, refetchInterval: 60000, refetchOnWindowFocus: true });

  const handleLogout = () => {
    void logout().catch(() => toast.error("No se pudo cerrar la sesión en el servidor."));
    setIsMobileOpen(false);
    // Limpia Zustand
    useEventsStore.getState().reset();
    useInterestStore.getState().reset();
    // Limpia cache de React Query
    queryClient.clear();
    router.replace('/auth/login');
  }

  const quickLinks = [
    { label: "Inicio", path: "/", href: "/", icon: House },
    ...(isAdmin ? [
      { label: "Eventos", path: "/admin/event-reviews", href: "/admin/event-reviews", icon: ClipboardCheck },
      { label: "Liquidaciones", path: "/admin/settlements", href: "/admin/settlements", icon: TicketCheckIcon },
      { label: "Soporte", path: "/admin/soporte", href: "/admin/soporte", icon: Headphones },
    ] : [
      { label: "Explorar", path: "/explorar", href: "/explorar", icon: Compass },
      { label: "Mapa", path: "/nearby", href: "/nearby", icon: MapPin },
      { label: "Tickets", path: "/tickets", href: user ? "/tickets" : getLoginHref("/tickets"), icon: TicketCheckIcon },
    ]),
    { label: "Perfil", path: "/profile", href: user ? `/profile/${user.id}` : getLoginHref("/profile"), icon: UserPlus },
  ];

  const menuItems = [
    { label: 'Inicio', path: '/', icon: <House /> },
    ...(user?.role === "admin" ? [{ label: "Eventos por aprobar", path: "/admin/event-reviews", icon: <ClipboardCheck /> }] : []),
    ...(user?.role === "publisher" ? [{ label: "Mis eventos", path: "/my-events", icon: <CalendarDays /> }] : []),
    ...(user?.role === "admin" ? [{ label: "Organizadores", path: "/admin/organizers", icon: <UserRoundCog /> }] : []),
    ...(user?.role === "admin" ? [{ label: "Liquidaciones", path: "/admin/settlements", icon: <TicketCheckIcon /> }] : []),
    ...(isAdmin ? [{ label: "Atención al cliente", path: "/admin/soporte", icon: <Headphones /> }] : []),
    ...(isAdmin ? [{ label: "Configuración", path: "/admin/settings", icon: <Settings /> }] : []),
    ...(user?.role === "publisher" ? [{ label: "Mis ventas", path: "/sales", icon: <TicketCheckIcon /> }] : []),
    ...(smartPayAllowed ? [{ label: "SmartPay", path: "/smartpay", icon: <Landmark /> }] : []),
    ...(!isAdmin && (user?.role === "publisher" || promoterAssignments.length) ? [{ label: "Promotores", path: "/promoters", icon: <UserPlus /> }] : []),
    ...(!isAdmin && canAccessEvents ? [{ label: "Control de acceso", path: "/access", icon: <TicketCheckIcon /> }] : []),
    ...(!isAdmin ? [{ label: 'Explorar', path: '/explorar', icon: <Compass /> }] : []),
    ...(!isAdmin && user?.role !== 'publisher' ? [{
      label: 'Cerca de ti',
      path: '/nearby',
      icon: <MapPin />
    }] : []),
    ...(!isAdmin && user?.role !== 'publisher' ? [{
      label: 'Tickets',
      path: user ? '/tickets' : getLoginHref('/tickets'),
      icon: <TicketCheckIcon />
    }] : []),
    ...(user && !isAdmin ? [{ label: "Mis casos", path: "/soporte", icon: <Headphones /> }] : []),
    {
      label: 'Perfil',
      path: user ? `/profile/${user.id}` : getLoginHref("/profile"),
      icon: <UserPlus />
    },
  ];

  return (
    <>

      {/* BOTÓN HAMBURGUESA */}
      <Button
        variant="outline"
        size="icon-lg"
        onClick={() => setIsMobileOpen(true)}
        type="button"
        aria-label="Abrir menú"
        aria-expanded={isMobileOpen}
        aria-controls="main-sidebar"
        className="fixed right-4 top-[calc(1rem+env(safe-area-inset-top))] z-40 rounded-lg border-neutral-700 bg-black text-white shadow hover:bg-neutral-900 hover:text-[var(--brand-accent)] lg:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </Button>

      <nav aria-label="Accesos rápidos" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-neutral-800 bg-neutral-950 px-1 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom))] lg:hidden">
        {quickLinks.map(({ label, path, href, icon: Icon }) => {
          const active = pathname === path || (path !== "/" && pathname.startsWith(`${path}/`))
            || (path === "/tickets" && pathname.startsWith("/ticket/"));

          return (
            <Link
              key={path}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-center text-[11px] font-semibold focus-visible:outline-2 focus-visible:outline-[var(--brand-accent)] ${active ? "text-[var(--brand-accent)]" : "text-neutral-200"}`}
            >
              <span className={`grid size-7 place-items-center rounded-full ${active ? "bg-neutral-800" : ""}`}>
                <Icon className="size-5" aria-hidden="true" />
              </span>
              {label}
            </Link>
          );
        })}
      </nav>

      {/* OVERLAY */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
        />
      )}


      <div
        id="main-sidebar"
        className={`
      fixed top-0 right-0 flex h-dvh lg:right-auto lg:left-0 w-64 max-w-full flex-col overflow-y-auto brand-scrollbar bg-black text-white border-l border-neutral-800 z-50 lg:border-l-0 lg:border-r
      transform transition-transform duration-300
      ${isMobileOpen ? "visible translate-x-0" : "invisible translate-x-full"}
      lg:visible lg:translate-x-0
    `}
      >

        <button type="button" aria-label="Cerrar menú" onClick={() => setIsMobileOpen(false)} className="absolute right-4 top-4 grid size-10 place-items-center rounded-lg border border-neutral-700 focus-visible:outline-2 focus-visible:outline-[var(--brand-accent)] lg:hidden">
          <X className="size-5" aria-hidden="true" />
        </button>
        <div className="flex h-[140px] shrink-0 items-center justify-start px-7 pb-3 pt-5">
          <Link href="/" aria-label="TheNextTicket, inicio" onClick={() => setIsMobileOpen(false)} className="rounded focus-visible:outline-2 focus-visible:outline-[#e5ff00]">
            <Image src="/images/logo/thenextticket-icon.png" width={866} height={470} alt="TheNextTicket" className="h-auto w-32 object-contain" priority />
          </Link>
        </div>

        {user && (
          <div className="border-b border-neutral-800 p-4">
            <AvatarProfile
              userId={user.id}
              name={user.name}
              username={user.username}
              image={user.avatar || ''}
              className='h-10 w-10'
            />
          </div>
        )}

        <nav className="p-4">
          <ul className="space-y-2">
            {menuItems.map((item) => (
              <SidebarItem
                key={item.path}
                {...item}
                onClick={() => setIsMobileOpen(false)}
              />
            ))}
          </ul>

          {user?.role === "publisher" && (
            <div className="mt-8 pt-6 border-t border-neutral-800">
              <button
                onClick={openDialog}
                className="brand-button brand-button-motion brand-button-prominent flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full px-4 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                <Plus className="w-5 h-5" />
                <span>Crear Evento</span>
              </button>
            </div>
          )}

          {user && (
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex w-full cursor-pointer items-center space-x-3 rounded-xl px-4 py-3 text-white transition-colors hover:bg-neutral-900 hover:text-[#e5ff00]"
            >
              <LogOut className="size-5" aria-hidden="true" />
              <span className="text-[13px] font-bold">Cerrar Sesión</span>
            </button>
          )}
        </nav>

        {!user && (
          <div className="mx-4 mt-auto mb-4 grid shrink-0 gap-2 rounded-2xl border border-neutral-800 bg-[#101010] p-3">
            <Link
              href={getLoginHref(pathname)}
              onClick={() => setIsMobileOpen(false)}
              className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-neutral-700 bg-neutral-900 px-3 text-xs font-bold text-white transition-colors hover:border-[var(--brand-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <LogIn className="size-4" aria-hidden="true" />
              Iniciar sesión
            </Link>
            <Link
              href={`/auth/register?redirect=${encodeURIComponent(pathname)}`}
              onClick={() => setIsMobileOpen(false)}
              className="brand-button brand-button-motion flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-bold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <UserPlus className="size-4" aria-hidden="true" />
              Crear una cuenta
            </Link>
          </div>
        )}
        {user && <CreateEventDialog open={isOpen} onOpenChange={closeDialog} />}
      </div>

    </>

  )
}
