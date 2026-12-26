"use client";

import { useSyncExternalStore } from "react";
import { readAccess } from "./access";
import { demoAccounts, type DemoAccount } from "./demo";

// UI simulation only. The future API must authorize every real operation.
const key = "notika.demo.role";
const changed = "notika-session-changed";
let memory: string | null = null;

export function setSession(account: DemoAccount | null) {
  memory = account?.role ?? null;
  try {
    if (memory) sessionStorage.setItem(key, memory);
    else sessionStorage.removeItem(key);
    sessionStorage.removeItem("notika.demo.context");
  } catch {
    // With blocked storage, keep the demo available until reload.
  }
  window.dispatchEvent(new Event(changed));
}

function subscribe(listener: () => void) {
  window.addEventListener(changed, listener);
  window.addEventListener("pageshow", listener);
  return () => {
    window.removeEventListener(changed, listener);
    window.removeEventListener("pageshow", listener);
  };
}

function read() {
  let role = memory;
  try { role = sessionStorage.getItem(key); } catch { /* memory only */ }
  return demoAccounts.find(item => item.role === role) ?? null;
}

export function useSession(): DemoAccount | null | undefined {
  const account = useSyncExternalStore(subscribe, read, () => undefined);
  if (account?.role !== "assistant") return account;
  const access = readAccess();
  return access.enabled ? { ...account, access } : null;
}
