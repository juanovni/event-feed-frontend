'use client';

import { AuthRequiredModal } from "@/components";
import Image from "next/image";
import Link from "next/link";

export default function EventsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="social-theme min-h-screen w-full bg-black text-white">
      <header className="flex h-24 items-center px-6 sm:px-10 lg:px-14">
        <Link href="/" aria-label="TheNextTicket, inicio" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e5ff00]">
          <Image src="/images/logo/thenextticket-login.png" width={1693} height={227} alt="TheNextTicket, tu plan, tu ticket" priority className="h-auto w-[200px] min-[360px]:w-[230px] sm:w-[290px]" />
        </Link>
      </header>
      <div className="mx-auto w-full max-w-6xl">
        {children}
        <AuthRequiredModal />
      </div>
    </div>
  );
}
