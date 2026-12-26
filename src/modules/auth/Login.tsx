"use client";

import { useRef, useState, type FormEvent } from "react";
import { Badge, Button } from "@/shared/ui/Controls";
import { Icon } from "@/shared/ui/Icon";
import { demoAccounts, matchAccount, type DemoAccount } from "./demo";
import styles from "./login.module.css";

export function Login() {
  const [active, setActive] = useState<DemoAccount | null>(null);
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
    fill();
    setActive(account);
  }

  if (active) {
    return (
      <section className={styles.card} aria-label="Sesión de demostración">
        <Badge tone={active.role === "admin" ? "draft" : "info"}>
          {active.role === "admin" ? "Administrador" : "Asistente"}
        </Badge>
        <h1 tabIndex={-1} ref={node => { node?.focus(); }}>¡Hola, {active.name}!</h1>
        <p className={styles.description}>{active.scope}</p>
        <p className={styles.note}>Sesión de prueba. Los datos reales todavía no están conectados.</p>
        <Button variant="secondary" onClick={() => setActive(null)}>Cerrar sesión</Button>
      </section>
    );
  }

  return (
    <section className={styles.card} aria-labelledby="login-title">
      <h1 id="login-title">Iniciar sesión</h1>
      <p className={styles.description}>Accede al panel de Notika.</p>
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
