"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUpRight, Eye, EyeOff, Headphones, LockKeyhole, Mail, Ticket } from "lucide-react";
import { GoogleAuthButton } from "@/components/ui/google-auth/GoogleAuthButton";
import { useAuthStore } from "@/store";
import { getSafeRedirectPath } from "@/utils";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const redirectTo = getSafeRedirectPath(searchParams.get("redirect"));
  const isPurchase = searchParams.get("intent") === "purchase";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !email.trim() || !password) return;
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      router.push(redirectTo);
    } catch {
      setError("No pudimos iniciar sesión. Verifica tus datos e inténtalo nuevamente.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="flex min-h-screen flex-col bg-black text-neutral-100">
    <header className="flex h-24 shrink-0 items-center justify-between gap-2 px-6 sm:px-10 lg:px-14">
      <Link href="/" aria-label="TheNextTicket, inicio" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e5ff00]">
        <Image src="/images/logo/thenextticket-login.png" width={1693} height={227} alt="TheNextTicket, tu plan, tu ticket" priority className="h-auto w-[200px] min-[360px]:w-[230px] sm:w-[290px]" />
      </Link>
      <div className="relative">
        <button type="button" aria-expanded={helpOpen} aria-controls="login-help" onClick={() => setHelpOpen(!helpOpen)} className="flex min-h-11 items-center gap-2 rounded px-2 text-sm text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e5ff00]">
          <Headphones className="size-4" aria-hidden="true" /><span>¿Necesitas ayuda?</span>
        </button>
        {helpOpen && <div id="login-help" role="status" className="absolute right-0 top-12 z-20 w-64 rounded-lg border border-neutral-700 bg-neutral-900 p-4 text-sm shadow-xl"><p className="font-semibold">¿No puedes entrar?</p><p className="mt-2 leading-relaxed text-neutral-400">Comprueba que tu correo y contraseña sean correctos.</p></div>}
      </div>
    </header>

    <main className="flex min-h-[475px] flex-1 items-center justify-center px-6 pb-14 pt-7 sm:pb-16">
      <section aria-labelledby="login-heading" className="w-full max-w-[400px]">
        <div className="mb-6 flex items-center gap-2.5 text-xs font-medium text-neutral-400"><Ticket className="size-4 text-[#e5ff00]" aria-hidden="true" /><span>EL PRÓXIMO PLAN EMPIEZA AQUÍ</span></div>
        <h1 id="login-heading" className="text-[38px] font-bold leading-[1.12] sm:text-[42px]">Entra a tu<br /><span className="text-[#e5ff00]">próximo plan.</span></h1>
        <p className="mb-8 mt-4 text-sm leading-relaxed text-neutral-400">{isPurchase ? "Inicia sesión o crea una cuenta para continuar con tu compra." : "Accede a tus entradas y descubre próximos eventos."}</p>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2"><label htmlFor="login-email" className="block text-sm font-medium">Correo electrónico</label><div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-4 size-4 text-neutral-400" aria-hidden="true" />
            <input id="login-email" type="email" name="email" autoComplete="email" placeholder="tu@correo.com" required value={email} onChange={event => setEmail(event.target.value)} className="h-12 w-full rounded-md border border-neutral-700 bg-neutral-950 hover:bg-[#1C2432] pl-11 pr-4 text-sm text-white placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-[#e5ff00]" />
          </div></div>
          <div className="space-y-2"><label htmlFor="login-password" className="block text-sm font-medium">Contraseña</label><div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-4 top-4 size-4 text-neutral-400" aria-hidden="true" />
            <input id="login-password" type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" placeholder="Tu contraseña" required value={password} onChange={event => setPassword(event.target.value)} className="h-12 w-full rounded-md border border-neutral-700 bg-neutral-950 hover:bg-[#1C2432] pl-11 pr-12 text-sm text-white placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-[#e5ff00]" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showPassword} className="absolute right-1 top-1 flex size-10 items-center justify-center rounded text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e5ff00]">{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
          </div></div>
          {error && <p role="alert" className="border-l-2 border-[#e5ff00] pl-3 text-sm leading-relaxed text-neutral-300">{error}</p>}
          <button type="submit" disabled={loading || !email.trim() || !password} className="flex h-[50px] w-full items-center justify-between rounded-md brand-button px-5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5ff00] disabled:cursor-not-allowed disabled:opacity-50">{loading ? "Ingresando..." : "Iniciar sesión"}<ArrowRight className="size-4" aria-hidden="true" /></button>
        </form>
        <div className="mt-5"><GoogleAuthButton mode="signin" redirectTo={redirectTo} disabled={loading} /></div>
        <div className="mt-6 text-center text-sm text-neutral-400">¿Aún no tienes cuenta?{" "}<Link href={`/auth/register?redirect=${encodeURIComponent(redirectTo)}${isPurchase ? "&intent=purchase" : ""}`} className="inline-flex items-center gap-1 font-semibold text-white hover:underline focus-visible:outline-2 focus-visible:outline-[#e5ff00]">Regístrate <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link></div>
      </section>
    </main>
    <footer className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-4 text-[11px] text-neutral-400 sm:px-10 lg:px-14"><span>© {new Date().getUTCFullYear()} THENEXTTICKET</span><span className="flex items-center gap-1.5"><LockKeyhole className="size-3" aria-hidden="true" /> Tus datos, siempre contigo.</span></footer>
  </div>;
}
