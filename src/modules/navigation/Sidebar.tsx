import Link from "next/link";
import { useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { Brand, Glasses } from "@/shared/ui/Brand";
import type { WebAccount } from "@/modules/auth/account";
import { canVisit, routes, type Route } from "./routes";
import styles from "./panel.module.css";

type Props = {
  account: WebAccount;
  current: Route;
  compact?: boolean;
  onClose?: () => void;
};

export function Sidebar({ account, current, compact, onClose }: Props) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const available = routes.filter(item => item.group !== "Cuenta" && (account.role === "admin" || item.slug !== "notificaciones") && canVisit(account, item.slug));
  const groups = [...new Set(available.map(item => item.group))];

  return (
    <div className={styles.side}>
      <div className={styles.brand}>
        <Link href="/dashboard" aria-label="Notika · Inicio" onClick={onClose}>
          {compact ? (
            <svg width="44" height="40" viewBox="24 0 464 320" aria-hidden><Glasses /></svg>
          ) : <Brand />}
        </Link>
        {onClose && <button aria-label="Cerrar menú" onClick={onClose}><X /></button>}
      </div>
      <nav className={styles.nav} aria-label="Navegación principal">
        {groups.map(group => {
          const expanded = compact || !collapsed[group];
          return (
            <div key={group} className={styles.group}>
              {!compact && group !== "Principal" && (
                <button className={styles.groupLabel} aria-expanded={expanded}
                  onClick={() => setCollapsed({ ...collapsed, [group]: !collapsed[group] })}>
                  {group}<ChevronDown size={15} aria-hidden />
                </button>
              )}
              {expanded && available.filter(item => item.group === group).map(item => (
                <Link key={item.slug} href={"/" + item.slug} aria-label={item.title}
                  aria-current={current.slug === item.slug ? "page" : undefined}
                  title={compact ? item.title : undefined} onClick={onClose}>
                  <item.icon aria-hidden size={19} strokeWidth={1.8} />
                  {!compact && item.title}
                </Link>
              ))}
            </div>
          );
        })}
      </nav>
      {!compact && <div className={styles.demo}>Sesión de prueba</div>}
    </div>
  );
}
