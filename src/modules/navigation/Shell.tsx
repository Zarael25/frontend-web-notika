"use client";

import {DailyReview} from "../evaluation/DailyReview";
import { GoogleConnection } from "../evaluation/GoogleConnection";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { redirect, usePathname } from "next/navigation";
import Link from "next/link";
import { Bell, ChevronDown, ChevronRight, LogOut, Menu, PanelLeft, Settings, UserRound } from "lucide-react";
import { useSession, signOut } from "@/modules/auth/session";
import { useDisplayName } from "../auth/preferences";
import { ThemePicker } from "@/shared/ui/ThemePicker";
import { AcademicSelector } from "./AcademicSelector";
import { EvaluationProvider } from "../evaluation/Evaluation";
import { Sidebar } from "./Sidebar";
import { canVisit, routeFor } from "./routes";
import styles from "./panel.module.css";

function viewport() {
  return window.innerWidth < 760 ? "mobile" : window.innerWidth < 1100 ? "tablet" : "desktop";
}
function subscribe(listener: () => void) {
  window.addEventListener("resize", listener);
  return () => window.removeEventListener("resize", listener);
}

function readCompact() {
  try { return localStorage.getItem("notika.compact") === "yes"; } catch { return false; }
}

export function Shell({ theme, children }: { theme: string; children: ReactNode }) {
  const account = useSession();
  const displayName = useDisplayName(account);
  const path = usePathname();
  const current = routeFor(path);
  const drawer = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(readCompact);
  const screen = useSyncExternalStore(subscribe, viewport, () => "desktop");
  const mobile = screen === "mobile";
  const compact = folded || screen === "tablet";

  useEffect(() => {
    drawer.current?.close();
    menu.current?.hidePopover();
  }, [path, screen]);

  if (account === undefined) return <main aria-busy="true" />;
  if (!account) redirect("/");
  if (!current || !canVisit(account, current.slug)) redirect("/dashboard");

  const admin = account.role === "admin";
  const toggleLabel = screen !== "desktop" ? "Abrir menú" : folded ? "Expandir menú" : "Contraer menú";
  function toggle() {
    if (screen !== "desktop") return drawer.current?.showModal();
    setFolded(!folded);
    try { localStorage.setItem("notika.compact", folded ? "no" : "yes"); } catch { /* Memory only */ }
  }

  return (
    <div className={styles.shell} data-compact={compact}>
      {!mobile && (
        <aside className={styles.rail}>
          <Sidebar account={account} current={current} compact={compact} />
        </aside>
      )}
      <dialog ref={drawer} aria-label="Menú lateral" className={styles.drawer}
        onClick={e => { if (e.target === e.currentTarget) drawer.current?.close(); }}>
        <Sidebar account={account} current={current} onClose={() => drawer.current?.close()} />
      </dialog>
      <div className={styles.workspace}>
        <header className={styles.header}>
          <button className={styles.tool} title={toggleLabel} aria-label={toggleLabel} onClick={toggle}>
            {screen === "desktop" ? <PanelLeft size={21} /> : <Menu size={21} />}
          </button>
          <div className={styles.crumbs}>
            <span>{current.group}</span><ChevronRight size={15} aria-hidden />
            <strong>{current.title}</strong>
          </div>
          <div className={styles.theme}><ThemePicker initial={theme} /></div>
          {canVisit(account, "notificaciones") && (
            <Link className={styles.tool} href="/notificaciones?accion=cuenta" title="Notificaciones" aria-label="Centro de notificaciones">
              <Bell size={20} />
            </Link>
          )}
          <button popoverTarget="account-menu" className={styles.user} aria-label={"Menú de " + displayName}>
            <span>{displayName.slice(0,2).toUpperCase()}</span>
            <strong>{displayName}</strong><ChevronDown size={16} />
          </button>
          <div popover="auto" id="account-menu" ref={menu} className={styles.popover}>
            <div><strong>{displayName}</strong><small>{admin ? "Administrador" : "Asistente"}</small></div>
            <Link href="/perfil" onClick={() => menu.current?.hidePopover()}><UserRound size={18} />Mi perfil</Link>
            {canVisit(account, "configuracion") && <Link href="/configuracion" onClick={() => menu.current?.hidePopover()}><Settings size={18} />Configuración</Link>}
            <button onClick={() => signOut()}><LogOut size={18} />Cerrar sesión</button>
          </div>
        </header>
        <main className={styles.main}>
          <EvaluationProvider key={account.role}>
            {admin && current.slug !== "luzmin" && <DailyReview manual={false}/>}
            {admin && current.slug === "importaciones" && <GoogleConnection />}
            {["instituciones","usuarios","perfil","configuracion","luzmin"].includes(current.slug) ? children :
              !admin && account.access?.assigned === false && current.slug === "dashboard" ?
              <section className={styles.placeholder}><h1>Sin clase habilitada</h1><p>El docente ha pausado el acceso a la clase de prueba.</p></section> : (
              <AcademicSelector catalogPage={current.slug === "materias" || current.slug === "profesores"} enrollments={current.slug === "matriculas"}
                configuring={current.slug === "gestiones"} classroom={"classroom" in current && current.classroom} role={account.role}>
                {children}
              </AcademicSelector>
            )}
          </EvaluationProvider>
        </main>
      </div>
    </div>
  );
}
