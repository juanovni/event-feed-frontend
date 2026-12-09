"use client";

import { useSmartPayAccess } from "@/hooks/useSmartPayAccess";
import { useAuthStore } from "@/store";
import { SmartPayAccounts } from "../sales/SmartPayAccounts";

export default function SmartPayPage() {
  const user = useAuthStore(state => state.user);
  const { data: allowed, isPending } = useSmartPayAccess();
  if (user?.role !== "publisher") return null;
  if (isPending) return <p role="status">Comprobando acceso a SmartPay…</p>;
  if (!allowed) return <p role="status">SmartPay aún no está disponible para tu cuenta.</p>;

  return (
    <div className="space-y-5 px-2 pt-12 md:pt-0">
      <h1 className="text-2xl font-bold">SmartPay</h1>
      <SmartPayAccounts key={user.id} userId={user.id} />
    </div>
  );
}
