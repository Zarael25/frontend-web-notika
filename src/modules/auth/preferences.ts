import { useSyncExternalStore } from "react";
import type { WebAccount } from "./account";

const prefix = "notika.demo.preference.";
const changed = "notika-preferences";
const fallback = new Map<string,string>();

export function readPreference(key: string) {
  if (fallback.has(key)) return fallback.get(key);
  try { return sessionStorage.getItem(prefix + key); } catch { return null; }
}

export function savePreference(key: string, value: string) {
  try {
    sessionStorage.setItem(prefix + key,value);
    fallback.delete(key);
  } catch { fallback.set(key,value); }
  window.dispatchEvent(new Event(changed));
}

function subscribe(listener: () => void) {
  window.addEventListener(changed,listener);
  return () => window.removeEventListener(changed,listener);
}

export function useDisplayName(account?: WebAccount | null) {
  return useSyncExternalStore(subscribe, () =>
    account ? readPreference("name." + account.role) || account.name : "", () => "");
}

export function defaultPush() { return readPreference("push") !== "off"; }
export function defaultSeparator() { return readPreference("separator") === "," ? "," : ";"; }
