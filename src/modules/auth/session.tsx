"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { WebAccount } from "./account";

const Session = createContext<WebAccount | null>(null);
export function useSession() { return useContext(Session); }

export function SessionProvider({ account, children }: { account: WebAccount; children: ReactNode }) {
  useEffect(() => {
    const leave = () => window.location.replace("/");
    const timer = window.setTimeout(leave, Math.max(0, Date.parse(account.expiresAt) - Date.now()));
    let active = true;
    async function check() {
      if (document.hidden) return;
      const response = await fetch("/api/session", { cache: "no-store" }).catch(() => null);
      const current = response?.ok ? await response.json() : null;
      if (active && (current?.expiresAt !== account.expiresAt || current?.role !== account.role)) leave();
    }
    window.addEventListener("focus", check);
    window.addEventListener("pageshow", check);
    const interval = window.setInterval(check, 60000);
    return () => {
      active = false;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", check);
      window.removeEventListener("pageshow", check);
    };
  }, [account]);
  return <Session.Provider value={account}>{children}</Session.Provider>;
}

export async function signOut() {
  const response = await fetch("/api/session", {
    method: "DELETE", headers: { "X-Notika-Client": "web" },
  }).catch(() => null);
  if (!response?.ok) {
    window.alert("No se pudo confirmar el cierre de sesión. Vuelve a intentarlo.");
    return;
  }
  try { sessionStorage.removeItem("notika.academic.context"); } catch { /* Storage blocked */ }
  window.location.replace("/");
}
