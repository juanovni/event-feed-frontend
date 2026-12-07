"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth/authStore";
import { clarityProjectId, consentKey, readConsent, startCatalogAnalytics, stopCatalogAnalytics, writeConsent } from "./clarity-consent";

export function CatalogAnalytics() {
  const hasSession = useAuthStore(state => Boolean(state.user || state.accessToken || state.refreshToken));
  const [consent, setConsent] = useState<ReturnType<typeof readConsent> | undefined>();
  const [showPreferences, setShowPreferences] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    if (!clarityProjectId) return;

    function syncConsent() {
      const current = readConsent();
      if (current !== "granted") stopCatalogAnalytics();
      setConsent(current);
    }

    function onStorage(event: StorageEvent) {
      if (event.key === null || event.key === consentKey) syncConsent();
    }

    syncConsent();
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", syncConsent);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", syncConsent);
    };
  }, []);

  useEffect(() => {
    if (hasSession || consent !== "granted") {
      if (hasSession) stopCatalogAnalytics();
      return;
    }

    const projectId = clarityProjectId;
    if (!projectId || window.location.search || window.location.hash) return;
    let cancelled = false;
    void import("@microsoft/clarity").then(({ default: clarity }) => {
      if (!cancelled) startCatalogAnalytics(clarity, projectId);
    }).catch(() => {
      // Leave the catalog usable if Clarity cannot load.
    });
    return () => { cancelled = true; };
  }, [consent, hasSession]);

  if (!clarityProjectId || hasSession || consent === undefined) return null;

  function choose(value: "granted" | "denied") {
    if (!writeConsent(value)) {
      setStorageError(true);
      if (value === "denied") stopCatalogAnalytics();
      return;
    }
    setStorageError(false);
    setConsent(value);
    setShowPreferences(false);
    if (value === "denied") stopCatalogAnalytics();
  }

  if (consent !== null && !showPreferences) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setShowPreferences(true)}
        className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-4 z-30 rounded-full border-neutral-700 bg-neutral-950 text-white hover:bg-neutral-900 hover:text-white"
      >
        Preferencias de analítica
      </Button>
    );
  }

  return (
    <section aria-labelledby="catalog-analytics-title" className="fixed right-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] lg:bottom-4 left-4 z-30 space-y-3 rounded-2xl border border-neutral-700 bg-neutral-950 p-4 text-white shadow-xl sm:left-auto sm:w-[26rem]">
      <h2 id="catalog-analytics-title" className="font-bold">Analítica opcional</h2>
      <p className="text-sm text-neutral-300">
        Si aceptas, usamos Microsoft Clarity para entender cómo se navega por el catálogo mediante mapas de calor y grabaciones de interacción. Puedes cambiar tu elección cuando quieras.
      </p>
      <Link href="/privacy-policy#analitica" className="text-sm text-[var(--brand-accent)] underline underline-offset-4">Política de privacidad</Link>
      {storageError && <p role="alert" className="text-sm text-neutral-300">Tu navegador no permite guardar esta preferencia.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => choose("denied")} className="border-neutral-600 bg-transparent text-white hover:bg-neutral-800 hover:text-white">
          Rechazar analítica
        </Button>
        <Button type="button" variant="outline" onClick={() => choose("granted")} className="border-neutral-600 bg-transparent text-white hover:bg-neutral-800 hover:text-white">
          Aceptar analítica
        </Button>
      </div>
    </section>
  );
}
