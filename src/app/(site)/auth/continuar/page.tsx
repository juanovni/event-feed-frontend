import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GoogleAuthButton } from "@/components/ui/google-auth/GoogleAuthButton";
import { getSafeRedirectPath } from "@/utils/getSafeRedirectPath";

export const metadata: Metadata = { title: "Continúa con tu compra" };

const photos = ["dj", "festival", "concierto"];

export default async function CheckoutAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string | string[] }>;
}) {
  const { redirect } = await searchParams;
  const destination = getSafeRedirectPath(typeof redirect === "string" ? redirect : undefined);
  const query = new URLSearchParams({ redirect: destination, intent: "purchase" });

  return (
    <div className="social-theme flex min-h-dvh flex-col bg-black text-white">
      <header className="mx-auto w-full max-w-6xl px-6 py-6">
        <Link href="/" aria-label="TheNextTicket, inicio" className="inline-block rounded focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
          <Image src="/images/logo/thenextticket-login.png" alt="" width={1693} height={227} className="h-auto w-[198px] sm:w-[240px]" />
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-2 md:grid md:flex-none md:grid-cols-[1.15fr_1fr] md:items-center md:gap-12 md:pb-12 md:pt-16">
        <div aria-hidden="true" className="grid h-[clamp(11.5rem,calc(52dvh-9rem),21rem)] shrink-0 grid-cols-3 items-center gap-2 md:h-[420px] md:gap-3">
          {photos.map((photo, index) => (
            <div key={photo} className={`relative overflow-hidden rounded-2xl bg-muted ${index === 1 ? "h-full" : "h-4/5"}`}>
              <Image src={`/images/auth/${photo}.jpg`} alt="" fill loading={index === 1 ? "eager" : undefined} sizes="(max-width: 767px) 32vw, 170px" className="object-cover" />
            </div>
          ))}
        </div>
        <section aria-labelledby="checkout-access-title" className="mx-auto mt-auto w-full max-w-[400px] text-center md:mt-0">
          <h1 id="checkout-access-title" className="text-3xl font-bold tracking-tight sm:text-4xl">
            Continúa con <span className="text-primary">tu compra</span>
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">Accede a tu cuenta o crea una para retomar tu selección.</p>
          <div className="mt-6 space-y-3">
            <GoogleAuthButton mode="signin" redirectTo={destination} showDivider={false} shape="pill" />
            <Button asChild className="brand-button min-h-11 w-full rounded-full">
              <Link href={`/auth/register?${query}`}>Crear cuenta con correo</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 w-full rounded-full">
              <Link href={`/auth/login?${query}`}>Ya tengo una cuenta</Link>
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
