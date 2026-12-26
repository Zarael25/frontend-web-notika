import type { ComponentProps, ReactNode } from "react";
import styles from "./ui.module.css";

export function Button({ variant = "primary", type = "button", ...props }:
  Omit<ComponentProps<"button">, "className"> & { variant?: "primary" | "secondary" }) {
  return <button type={type} className={styles[variant]} {...props} />;
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className={styles.panel}><h2>{title}</h2>{children}</section>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}>{label}{children}</label>;
}

export function Badge({ tone, children }: {
  tone: "success" | "info" | "draft" | "pending"; children: ReactNode;
}) {
  return <span className={styles.badge} data-tone={tone}>{children}</span>;
}
