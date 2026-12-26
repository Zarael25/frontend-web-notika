"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/shared/ui/Controls";
import { Icon } from "@/shared/ui/Icon";
import styles from "./login.module.css";

export function Login() {
  const [busy, setBusy] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const userInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Completa el usuario y la contraseña.");
      (!username.trim() ? userInput : passwordInput).current?.focus();
      return;
    }
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      if (response.ok) {
        window.location.replace("/dashboard");
        return;
      }
      if (response.status === 429) setError("Demasiados intentos. Inténtalo más tarde.");
      else if (response.status >= 500) setError("El servicio de acceso no está disponible.");
      else setError("Verifica tu usuario y contraseña de acceso web.");
    } catch {
      setError("No se pudo conectar con Notika.");
    }
    setBusy(false);
  }

  return (
    <section className={styles.card} aria-labelledby="login-title">
      <h1 id="login-title">Iniciar sesión</h1>
      <p className={styles.description}>Acceso para administración y asistentes. Si eres estudiante, ingresa desde la app móvil de Notika.</p>
      <form onSubmit={signIn} onChange={() => setError("")} method="post">
        <div>
          <label htmlFor="username">Usuario</label>
          <div className={styles.control}>
            <Icon name="user" size={20} />
            <input id="username" autoComplete="username" ref={userInput} value={username} autoCapitalize="none" spellCheck={false}
              placeholder="Ingresa tu usuario" aria-required="true" aria-describedby="login-error"
              onChange={event => setUsername(event.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="password">Contraseña</label>
          <div className={styles.control}>
            <Icon name="lock" size={20} />
            <input id="password" autoComplete="current-password" ref={passwordInput} type={visible ? "text" : "password"}
              placeholder="Ingresa tu contraseña" value={password} aria-required="true"
              aria-describedby="login-error" onChange={event => setPassword(event.target.value)} />
            <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setVisible(!visible)}>
              <Icon name={visible ? "eyeOff" : "eye"} size={20} />
            </button>
          </div>
        </div>
        <p role="alert" id="login-error" className={styles.error}>{error}</p>
        <Button type="submit" disabled={busy}>{busy ? "Ingresando…" : "Ingresar"} <Icon name="arrow" size={20} /></Button>
      </form>
    </section>
  );
}
