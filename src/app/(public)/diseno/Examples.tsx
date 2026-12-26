"use client";

import { useState } from "react";
import { Button, Field } from "@/shared/ui/Controls";
import { Icon } from "@/shared/ui/Icon";
import styles from "./page.module.css";

const palette = [
  ["Lima", "#C6FF00"], ["Cian", "#22D3EE"], ["Violeta", "#A78BFA"],
  ["Tinta", "#020617"], ["Nieve", "#F8FAFC"],
];

export function Palette() {
  const [message, setMessage] = useState("");
  async function copy(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setMessage(hex + " copiado");
    } catch {
      setMessage("Copia manualmente " + hex);
    }
  }
  return (
    <div className={styles.palette}>
      {palette.map(([name, hex]) => (
        <button type="button" key={hex} aria-label={`Copiar ${name} ${hex}`} onClick={() => copy(hex)}>
          <span className={styles.swatch} style={{ backgroundColor: hex }} />
          <span className={styles.label}>
            <span><strong>{name}</strong><small>{hex}</small></span>
            <Icon name={message === hex + " copiado" ? "check" : "copy"} size={16} />
          </span>
        </button>
      ))}
      <span className={styles.feedback} role="status">{message || "Pulsa un color para copiarlo"}</span>
    </div>
  );
}

const limits = { "Práctico": 40, "Examen": 45 };

export function FormExample() {
  const [category, setCategory] = useState<keyof typeof limits>("Práctico");
  const [score, setScore] = useState("36");
  const [preview, setPreview] = useState(false);
  const max = limits[category];
  const invalid = !score.trim() || !Number.isFinite(Number(score)) || Number(score) < 0 || Number(score) > max;

  return (
    <form onSubmit={event => { event.preventDefault(); setPreview(true); }}
      onReset={() => { setCategory("Práctico"); setScore("36"); setPreview(false); }}>
      <div className={styles.fields}>
        <Field label="Categoría">
          <select value={category} onChange={event => {
            setCategory(event.target.value as keyof typeof limits);
            setPreview(false);
          }}>
            {Object.keys(limits).map(name => <option key={name}>{name}</option>)}
          </select>
        </Field>
        <Field label={`Nota sobre ${max}`}>
          <input type="number" step="any" min={0} max={max} value={score}
            aria-invalid={invalid} aria-describedby="result"
            onChange={event => { setScore(event.target.value); setPreview(false); }} />
        </Field>
      </div>
      <div className={styles.actions}>
        <Button type="submit" disabled={invalid}><Icon name="check" /> Probar nota</Button>
        <Button variant="secondary" type="reset"><Icon name="reset" /> Restablecer</Button>
      </div>
      <p role="status" id="result" className={invalid ? styles.error : styles.result}>
        {invalid ? `Escribe una nota entre 0 y ${max}.` : preview ?
          `${category} · ${Number(score)}/${max} puntos. Solo vista previa.` : "Ejemplo sin guardar ni publicar datos."}
      </p>
    </form>
  );
}
