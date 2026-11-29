"use client";

import { Sidebar } from "@/components";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/store";

export default function FeedLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const hasSidebar = useAuthStore(state => Boolean(state.user));
  const isFullWidth = isHome || pathname === "/nearby";
  return (
    <main className="social-theme min-h-screen bg-black text-white">

      <Sidebar />

      <div className={isHome ? `p-2 ${hasSidebar ? "md:ml-64" : ""}` : "md:ml-64 p-2 md:p-6 transition-all"}>

        <div className={isFullWidth ? "w-full" : "max-w-5xl mx-auto"}>
          {children}
        </div>
      </div>

    </main>
  );
}
