"use client";

import { useState } from "react";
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

export function ThemePicker({ initial }: { initial: string }) {
  const [selected, setSelected] = useState(initial);
  function choose(theme: string) {
    applyTheme(theme);
    setSelected(theme);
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
