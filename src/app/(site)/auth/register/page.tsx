"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, ArrowUpRight, CheckCircle2, Circle, Eye, EyeOff, Headphones, LockKeyhole, Mail, Ticket } from "lucide-react";
import { GoogleAuthButton } from "@/components/ui/google-auth/GoogleAuthButton";
import { useAuthStore } from "@/store";
import { useCategories } from "@/hooks";
import { VerificationModal } from "@/components";
import type { Category } from "@/interfaces";
import { buildPhoneNumber, DEFAULT_PHONE_COUNTRY_CODE, getSafeRedirectPath, PHONE_COUNTRY_CODES } from "@/utils";

const inputClass = "h-12 w-full rounded-md border border-neutral-700 bg-neutral-950 px-4 text-sm text-white placeholder:text-neutral-500 hover:bg-[#1C2432] focus-visible:outline-2 focus-visible:outline-[#e5ff00]";
const primaryClass = "flex h-[50px] w-full items-center justify-center gap-2 rounded-md brand-button px-5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e5ff00] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryClass = "h-[50px] w-full rounded-md border border-neutral-700 px-5 text-sm font-bold text-white hover:bg-neutral-900 hover:text-[#e5ff00] focus-visible:outline-2 focus-visible:outline-[#e5ff00]";

export default function RegisterStepper() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register, preRegister } = useAuthStore();
  const { data: categories } = useCategories();
  const redirectTo = getSafeRedirectPath(searchParams.get("redirect"));
  const isPurchase = searchParams.get("intent") === "purchase";
  const [step, setStep] = useState(0);
  const [showVerification, setShowVerification] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [phoneCountryCode, setPhoneCountryCode] = useState(DEFAULT_PHONE_COUNTRY_CODE);
  const [form, setForm] = useState({ email: "", password: "", name: "", phone: "", birthdate: "", gender: "", categories: [] as string[] });

  const passwordLength = [...form.password].length;
  const passwordBytes = new TextEncoder().encode(form.password).length;
  const passwordRules = [
    { label: `Al menos 15 caracteres (${Math.min(passwordLength, 15)}/15)`, valid: passwordLength >= 15 },
    { label: "Al menos 1 número", valid: /[0-9]/.test(form.password) },
    { label: "Al menos 1 letra minúscula", valid: /\p{Ll}/u.test(form.password) },
    { label: "Al menos 1 letra mayúscula", valid: /\p{Lu}/u.test(form.password) },
  ];
  const passwordValid = passwordRules.every(rule => rule.valid) && passwordBytes <= 72;
  const next = () => { setError(""); setStep(current => current + 1); };
  const back = () => { setError(""); setStep(current => current - 1); };

  async function handleStep0Continue() {
    if (isLoading) return;
    try {
      setIsLoading(true); setError("");
      await preRegister({ email: form.email, password: form.password });
      setShowVerification(true);
    } catch {
      setError("No pudimos enviar el código. Comprueba tus datos e inténtalo nuevamente.");
    } finally { setIsLoading(false); }
  }
  async function handleRegister() {
    if (isLoading) return;
    try {
      setIsLoading(true); setError("");
      await register({ name: form.name, lastName: "", email: form.email, phone: buildPhoneNumber(phoneCountryCode, form.phone), password: form.password, birthdate: form.birthdate, gender: form.gender, categories: form.categories });
      router.push(redirectTo);
    } catch {
      setError("No pudimos completar el registro. Inténtalo nuevamente.");
    } finally { setIsLoading(false); }
  }
  function toggleInterest(id: string) {
    setForm(prev => ({ ...prev, categories: prev.categories.includes(id) ? prev.categories.filter(item => item !== id) : [...prev.categories, id] }));
  }

  return <div className="flex min-h-screen flex-col bg-black text-neutral-100">
    <header className="flex h-24 shrink-0 items-center justify-between gap-2 px-6 sm:px-10 lg:px-14">
      <Link href="/" aria-label="TheNextTicket, inicio" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e5ff00]"><Image src="/images/logo/thenextticket-login.png" width={1693} height={227} alt="TheNextTicket, tu plan, tu ticket" priority className="h-auto w-[200px] min-[360px]:w-[230px] sm:w-[290px]" /></Link>
      <div className="relative"><button type="button" aria-expanded={helpOpen} aria-controls="register-help" onClick={() => setHelpOpen(!helpOpen)} className="flex min-h-11 items-center gap-2 rounded px-2 text-sm text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e5ff00]"><Headphones className="size-4" aria-hidden="true" /><span>¿Necesitas ayuda?</span></button>
        {helpOpen && <div id="register-help" role="status" className="absolute right-0 top-12 z-20 w-64 rounded-lg border border-neutral-700 bg-neutral-900 p-4 text-sm shadow-xl"><p className="font-semibold">¿Necesitas ayuda para registrarte?</p><p className="mt-2 leading-relaxed text-neutral-400">Comprueba tus datos y revisa el correo donde recibirás tu código de verificación.</p></div>}
      </div>
    </header>
    <AnimatePresence>{showVerification && <VerificationModal email={form.email} onSuccess={() => { setShowVerification(false); next(); }} onClose={() => setShowVerification(false)} />}</AnimatePresence>
    <main className="flex flex-1 items-center justify-center px-6 pb-14 pt-7 sm:pb-16">
      <section className="w-full max-w-[400px]" aria-label="Crear cuenta">
        <div className="mb-6 flex items-center gap-2.5 text-xs font-medium text-neutral-400"><Ticket className="size-4 text-[#e5ff00]" aria-hidden="true" /><span>EL PRÓXIMO PLAN EMPIEZA AQUÍ</span></div>
        <p className="mb-2 text-xs text-neutral-400">Paso {step + 1} de 4</p>
        <div className="mb-7 h-1 overflow-hidden rounded-full bg-neutral-800" role="progressbar" aria-label="Progreso del registro" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step + 1}><motion.div className="h-full bg-[#e5ff00]" animate={{ width: `${((step + 1) / 4) * 100}%` }} /></div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.2 }} className="space-y-6">
            {step === 0 && <>
              <div><h1 className="text-[38px] font-bold leading-[1.12] sm:text-[42px]">Tu próximo plan<br /><span className="text-[#e5ff00]">te está esperando.</span></h1><p className="mt-4 text-sm leading-relaxed text-neutral-400">{isPurchase ? "Por favor, ingresa tu correo electrónico para comenzar el proceso de compra:" : "Crea tu cuenta y encuentra tu próxima experiencia."}</p></div>
              <div className="space-y-2"><label htmlFor="register-email" className="block text-sm font-medium">Correo electrónico</label><div className="relative"><Mail className="pointer-events-none absolute left-4 top-4 size-4 text-neutral-400" aria-hidden="true" /><input id="register-email" type="email" autoComplete="email" placeholder="tu@correo.com" className={`${inputClass} pl-11`} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></div></div>
              <div className="space-y-2"><label htmlFor="register-password" className="block text-sm font-medium">Contraseña</label><div className="relative"><LockKeyhole className="pointer-events-none absolute left-4 top-4 size-4 text-neutral-400" aria-hidden="true" /><input id="register-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Crea tu contraseña" className={`${inputClass} pl-11 pr-12`} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showPassword} className="absolute right-1 top-1 flex size-10 items-center justify-center rounded text-neutral-400 hover:text-white focus-visible:outline-2 focus-visible:outline-[#e5ff00]">{showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></div>
                <div className="space-y-2 text-xs text-neutral-400" aria-live="polite"><p className="font-medium text-neutral-200">Requisitos de la contraseña:</p>{passwordRules.map(rule => <p key={rule.label} className={`flex items-center gap-2 ${rule.valid ? "text-[#e5ff00]" : "text-neutral-400"}`}>{rule.valid ? <CheckCircle2 size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}<span>{rule.label} <span className="sr-only">{rule.valid ? "cumplido" : "pendiente"}</span></span></p>)}<p>Puedes usar una frase con espacios, números o símbolos.</p>{passwordBytes > 72 && <p role="alert" className="text-neutral-200">La contraseña es demasiado larga. Prueba una más corta.</p>}</div>
              </div>
              <button type="button" onClick={handleStep0Continue} disabled={!form.email.trim() || !passwordValid || isLoading} className={primaryClass}>{isLoading ? "Enviando código..." : "Continuar"}<ArrowRight className="size-4" aria-hidden="true" /></button>
              <GoogleAuthButton mode="signup" redirectTo={redirectTo} disabled={isLoading || showVerification} />
            </>}
            {step === 1 && <>
              <div><h1 className="text-3xl font-bold">Cuéntanos <span className="text-[#e5ff00]">sobre ti.</span></h1><p className="mt-3 text-sm text-neutral-400">Completa tus datos para continuar.</p></div>
              <div className="space-y-2"><label htmlFor="register-name" className="block text-sm font-medium">Nombres completos</label><input id="register-name" autoComplete="name" placeholder="Tus nombres" className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-2"><label htmlFor="register-phone" className="block text-sm font-medium">Celular (opcional)</label><div className="flex gap-2"><select aria-label="Código de país" value={phoneCountryCode} onChange={e => setPhoneCountryCode(e.target.value)} className="h-12 w-36 rounded-md border border-neutral-700 bg-neutral-950 px-2 text-sm text-white focus-visible:outline-2 focus-visible:outline-[#e5ff00]">{PHONE_COUNTRY_CODES.map(country => <option key={country.code} value={country.code}>{country.label} {country.code}</option>)}</select><input id="register-phone" type="tel" autoComplete="tel-national" inputMode="numeric" placeholder="987654321" className={inputClass} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} /></div></div>
              <div className="space-y-2"><label htmlFor="register-birthdate" className="block text-sm font-medium">Fecha de nacimiento</label><input id="register-birthdate" type="date" autoComplete="bday" className={`${inputClass} [color-scheme:dark]`} value={form.birthdate} onChange={e => setForm({ ...form, birthdate: e.target.value })} /></div>
              <div className="flex gap-2"><button type="button" onClick={back} className={secondaryClass}>Atrás</button><button type="button" onClick={next} disabled={!form.name || !form.birthdate} className={primaryClass}>Continuar <ArrowRight className="size-4" /></button></div>
            </>}
            {step === 2 && <>
              <div><h1 className="text-3xl font-bold">¿Cuál es tu <span className="text-[#e5ff00]">género?</span></h1></div>
              <div className="space-y-3">{["Mujer", "Hombre", "No binario", "Prefiero no decirlo"].map(gender => <label key={gender} className={`flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 text-sm hover:bg-[#1C2432] ${form.gender === gender ? "border-[#e5ff00]" : "border-neutral-700"}`}><span>{gender}</span><input type="radio" name="gender" className="accent-[#e5ff00]" checked={form.gender === gender} onChange={() => setForm({ ...form, gender })} /></label>)}</div>
              <div className="flex gap-2"><button type="button" onClick={back} className={secondaryClass}>Atrás</button><button type="button" onClick={next} disabled={!form.gender} className={primaryClass}>Continuar <ArrowRight className="size-4" /></button></div>
            </>}
            {step === 3 && <>
              <div><h1 className="text-3xl font-bold">Elige tus <span className="text-[#e5ff00]">intereses.</span></h1><p className="mt-3 text-sm text-neutral-400">Selecciona al menos 3 para encontrar planes para ti.</p></div>
              <div className="grid grid-cols-2 gap-2">{(categories ?? []).map((cat: Category) => { const active = form.categories.includes(cat.id); return <button type="button" key={cat.id} aria-pressed={active} onClick={() => toggleInterest(cat.id)} className={`rounded-lg border p-3 text-sm focus-visible:outline-2 focus-visible:outline-[#e5ff00] ${active ? "border-[#e5ff00] bg-[#e5ff00] text-black" : "border-neutral-700 text-white hover:bg-[#1C2432]"}`}>{cat.name}</button>; })}</div>
              <div className="flex gap-2"><button type="button" onClick={back} className={secondaryClass}>Atrás</button><button type="button" onClick={handleRegister} disabled={form.categories.length < 3 || isLoading} className={primaryClass}>{isLoading ? "Registrando..." : "Finalizar"}<ArrowRight className="size-4" /></button></div>
            </>}
            {error && <p role="alert" className="border-l-2 border-[#e5ff00] pl-3 text-sm leading-relaxed text-neutral-300">{error}</p>}
          </motion.div>
        </AnimatePresence>
        <div className="mt-6 text-center text-sm text-neutral-400">¿Ya tienes cuenta?{" "}<Link href={`/auth/login?redirect=${encodeURIComponent(redirectTo)}${isPurchase ? "&intent=purchase" : ""}`} className="inline-flex items-center gap-1 font-semibold text-white hover:underline focus-visible:outline-2 focus-visible:outline-[#e5ff00]">Inicia sesión <ArrowUpRight className="size-3.5" aria-hidden="true" /></Link></div>
      </section>
    </main>
    <footer className="flex min-h-16 flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-4 text-[11px] text-neutral-400 sm:px-10 lg:px-14"><span>© {new Date().getUTCFullYear()} THENEXTTICKET</span><span className="flex items-center gap-1.5"><LockKeyhole className="size-3" aria-hidden="true" /> Tus datos, siempre contigo.</span></footer>
  </div>;
}
