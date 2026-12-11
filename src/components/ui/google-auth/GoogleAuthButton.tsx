"use client";

import { isAxiosError } from "axios";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useAuthStore } from "@/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GoogleButtonShape = "rectangular" | "pill";

type GoogleIdentity = {
  initialize(config: { client_id: string; callback: (response: { credential: string }) => void }): void;
  renderButton(element: HTMLElement, options: {
    theme: "outline" | "filled_black";
    size: "large";
    text: "continue_with" | "signup_with";
    logo_alignment?: "center";
    shape: GoogleButtonShape;
    width: number;
    locale: string;
  }): void;
};

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();

export function GoogleAuthButton({ mode, redirectTo, disabled, showDivider = true, shape = "rectangular" }: {
  mode: "signin" | "signup";
  redirectTo: string;
  disabled?: boolean;
  showDivider?: boolean;
  shape?: GoogleButtonShape;
}) {
  const router = useRouter();
  const loginWithGoogle = useAuthStore(state => state.loginWithGoogle);
  const container = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [linkCredential, setLinkCredential] = useState("");
  const [password, setPassword] = useState("");

  const submit = useCallback(async (credential: string, accountPassword?: string) => {
    if (busy.current) return;
    busy.current = true;
    setError("");
    setPending(true);
    try {
      await loginWithGoogle(credential, accountPassword);
      setLinkCredential("");
      setPassword("");
      router.push(redirectTo);
    } catch (failure) {
      const detail = isAxiosError(failure) ? failure.response?.data : undefined;
      if (detail?.code === "GOOGLE_LINK_REQUIRED" || detail?.code === "GOOGLE_LINK_PASSWORD_INVALID") {
        setLinkCredential(credential);
      } else {
        setLinkCredential("");
        setPassword("");
      }
      setError(typeof detail?.message === "string" ? detail.message : "No pudimos continuar con Google. Inténtalo de nuevo.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, [loginWithGoogle, redirectTo, router]);

  useEffect(() => {
    if (!ready || !clientId || !container.current) return;
    const identity = (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id;
    if (!identity) {
      setError("No pudimos cargar el botón de Google.");
      return;
    }
    const button = container.current;
    let active = true;
    identity.initialize({
      client_id: clientId,
      callback: ({ credential }) => {
        if (active && credential) void submit(credential);
      },
    });
    identity.renderButton(button, {
      theme: mode === "signin" ? "outline" : "filled_black",
      size: "large",
      text: mode === "signup" ? "signup_with" : "continue_with",
      logo_alignment: mode === "signin" ? "center" : undefined,
      shape,
      width: Math.min(button.clientWidth, 400),
      locale: "es",
    });
    return () => { active = false; button.replaceChildren(); };
  }, [mode, ready, shape, submit]);

  if (!clientId) return null;

  function linkAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (linkCredential && password && !disabled) void submit(linkCredential, password);
  }

  return (
    <div className="space-y-3">
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
        onReady={() => setReady(true)} onError={() => setError("No pudimos cargar el botón de Google.")} />
      {showDivider && <div className="flex items-center gap-3 text-xs text-neutral-400">
        <span className="h-px flex-1 bg-neutral-800" aria-hidden="true" />
        o continúa con Google
        <span className="h-px flex-1 bg-neutral-800" aria-hidden="true" />
      </div>}
      <div
        ref={container}
        inert={pending || disabled}
        className={shape === "pill"
          ? "grid h-11 w-full grid-cols-[minmax(0,1fr)] items-center overflow-hidden rounded-full has-[iframe]:bg-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary [&_iframe]:[clip-path:inset(4px_12px_round_9999px)]"
          : "min-h-10 w-full"}
      />
      {pending && <p role="status" className="text-sm text-neutral-400">Verificando tu cuenta…</p>}
      {error && <p role={linkCredential ? "status" : "alert"} className="text-sm text-neutral-300">{error}</p>}
      {linkCredential && (
        <form className="space-y-3" onSubmit={linkAccount}>
          <Label htmlFor="google-link-password">Contraseña de TheNextTicket</Label>
          <Input id="google-link-password" type="password" autoComplete="current-password"
            className="border-neutral-700 bg-neutral-950 text-white" value={password}
            onChange={event => setPassword(event.target.value)} required disabled={pending || disabled} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="brand-button" disabled={pending || disabled || !password}>Vincular Google</Button>
            <Button type="button" variant="ghost" disabled={pending}
              onClick={() => { setLinkCredential(""); setPassword(""); setError(""); }}>Cancelar</Button>
          </div>
        </form>
      )}
    </div>
  );
}
