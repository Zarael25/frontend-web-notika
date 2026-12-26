"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./Icon";
import styles from "./ui.module.css";

const modes = [
  ["light", "Claro", "sun"],
  ["dark", "Oscuro", "moon"],
  ["system", "Sistema", "monitor"],
] as const;

function applyTheme(theme: string) {
  document.documentElement.setAttribute("data-theme", theme);
  document.cookie = "notika-theme=" + theme + "; Path=/; Max-Age=31536000; SameSite=Lax";
}

function subscribe(refresh: () => void) {
  window.addEventListener("notika-theme", refresh);
  return () => window.removeEventListener("notika-theme", refresh);
}

export function ThemePicker({ initial = "system" }: { initial?: string }) {
  const selected = useSyncExternalStore(subscribe,
    () => document.documentElement.getAttribute("data-theme") || initial, () => initial);
  function choose(theme: string) {
    applyTheme(theme);
    window.dispatchEvent(new Event("notika-theme"));
  }

  return (
    <div className={styles.modes} role="group" aria-label="Tema de la interfaz">
      {modes.map(([key, label, icon]) => (
        <button key={key} type="button" aria-label={label} title={label} aria-pressed={selected === key}
          onClick={() => choose(key)}>
          <Icon name={icon} /><span>{label}</span>
        </button>
      ))}
    </div>
  );
}
