"use client";

import { useRef, useState, type FormEvent } from "react";
import { redirect } from "next/navigation";
import { setSession, useSession } from "./session";
import { Button } from "@/shared/ui/Controls";
import { Icon } from "@/shared/ui/Icon";
import { readAccess } from "./access";
import { demoAccounts, matchAccount, type DemoAccount } from "./demo";
import styles from "./login.module.css";

export function Login() {
  const active = useSession();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const userInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  function fill(account?: DemoAccount) {
    setUsername(account?.username ?? "");
    setPassword(account?.password ?? "");
    setVisible(false);
    setError("");
  }

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!username.trim() || !password) {
      setError("Completa el usuario y la contraseña.");
      (!username.trim() ? userInput : passwordInput).current?.focus();
      return;
    }
    const account = matchAccount(username, password);
    if (!account) {
      setError("Usuario o contraseña incorrectos. Prueba con una cuenta de demostración.");
      setPassword("");
      setVisible(false);
      passwordInput.current?.focus();
      return;
    }
    if (account.role === "assistant" && !readAccess().enabled) {
      setError("Acceso de Luzmin pausado en esta pestaña. El administrador puede reactivarlo en Usuarios y permisos.");
      return;
    }
    fill();
    setSession(account);
  }

  if (active) redirect("/dashboard");

  return (
    <section className={styles.card} aria-labelledby="login-title">
      <h1 id="login-title">Iniciar sesión</h1>
      <p className={styles.description}>Acceso para administración y asistentes. Si eres estudiante, ingresa desde la app móvil de Notika.</p>
      <form onSubmit={signIn} onChange={() => setError("")} autoComplete="off">
        <div>
          <label htmlFor="username">Usuario</label>
          <div className={styles.control}>
            <Icon name="user" size={20} />
            <input id="username" ref={userInput} value={username} autoCapitalize="none" spellCheck={false}
              placeholder="Ingresa tu usuario" aria-required="true" aria-describedby="login-error"
              onChange={event => setUsername(event.target.value)} />
          </div>
        </div>
        <div>
          <label htmlFor="password">Contraseña</label>
          <div className={styles.control}>
            <Icon name="lock" size={20} />
            <input id="password" ref={passwordInput} type={visible ? "text" : "password"}
              placeholder="Ingresa tu contraseña" value={password} aria-required="true"
              aria-describedby="login-error" onChange={event => setPassword(event.target.value)} />
            <button type="button" aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setVisible(!visible)}>
              <Icon name={visible ? "eyeOff" : "eye"} size={20} />
            </button>
          </div>
        </div>
        <p role="alert" id="login-error" className={styles.error}>{error}</p>
        <Button type="submit">Ingresar <Icon name="arrow" size={20} /></Button>
      </form>
      <div className={styles.demo}>
        <p>Usa solo cuentas de prueba</p>
        <div className={styles.accounts}>
          {demoAccounts.map(account => (
            <button type="button" key={account.role} aria-pressed={username === account.username && password === account.password}
              onClick={() => fill(account)}>
              <Icon name={account.role === "admin" ? "shield" : "spark"} size={19} />
              {account.label}
            </button>
          ))}
        </div>
        <p>Selecciona una para completar los campos.</p>
      </div>
    </section>
  );
}
