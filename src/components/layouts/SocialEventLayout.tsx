"use client";

import { usePathname } from "next/navigation";
import { AuthGuard } from "@/components/providers/AuthGuard";
import { AssistantWidget } from "@/components/assistant/AssistantWidget";
import { SocialHeader } from "./SocialHeader";
import { Sidebar } from "@/components/ui/sidebar/Sidebar";

const publicPaths = new Set(["/", "/explorar", "/nearby", "/como-funciona"]);
export default function FeedLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isPublic = publicPaths.has(pathname);
  const isFullWidth = isHome || pathname === "/nearby" || pathname === "/explorar" || pathname === "/sales" || pathname === "/admin/settlements" || pathname === "/admin/soporte" || pathname === "/soporte";

  return (
    <main className="social-theme min-h-screen bg-black text-white pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
      <Sidebar />
      <SocialHeader />
      <div className={`lg:ml-64 ${isHome ? "p-2" : "p-2 md:p-6"}`}>
        <div className={isFullWidth ? "w-full" : "mx-auto max-w-5xl"}>
          {isPublic ? children : <AuthGuard>{children}</AuthGuard>}
        </div>
      </div>
      <AssistantWidget />
    </main>
  );
}
