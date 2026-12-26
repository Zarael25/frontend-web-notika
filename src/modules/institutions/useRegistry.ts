import { useMemo, useSyncExternalStore } from "react";
import { readRegistry, registryKey, registrySnapshot } from "./registry";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener(registryKey, refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener(registryKey, refresh);
  };
}

export function useRegistry() {
  const raw = useSyncExternalStore(subscribe, registrySnapshot, () => null);
  return useMemo(() => readRegistry(raw), [raw]);
}
