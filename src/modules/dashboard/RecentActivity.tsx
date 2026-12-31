import Link from "next/link";
import { useRecentAudit } from "../evaluation/Evaluation";
import { useState } from "react";
import { Sparkles, UserRound } from "lucide-react";
import type { WebRole } from "@/modules/auth/account";
import { useAcademicFilters } from "@/modules/navigation/AcademicSelector";
import styles from "./activity.module.css";

const authors = { all: "Todos", admin: "Álvaro", assistant: "Luzmin" };
const assigned = "Informática · 5.º A";
const math = "Matemáticas · 4.º B";
type Event = [term: string, date: string, author: WebRole, classroom: string, action: string];

// Fictional local times, newest first within each period.
const samples: Record<string, Event[]> = {
  jose: [
    ["3.er trimestre", "2026-11-26T15:20", "admin", assigned, "publicó las notas del examen final"],
    ["3.er trimestre", "2026-11-26T14:30", "assistant", assigned, "comprobó las notas del examen con Classroom"],
    ["2.º trimestre", "2026-08-18T11:05", "assistant", assigned, "preparó un borrador de calificaciones"],
    ["2.º trimestre", "2026-08-17T09:10", "admin", assigned, "creó el práctico de hojas de cálculo"],
    ["1.er trimestre", "2026-04-24T16:35", "assistant", assigned, "comparó las notas del práctico 2 con Classroom"],
    ["1.er trimestre", "2026-04-24T15:42", "admin", math, "registró las notas del examen 1"],
    ["1.er trimestre", "2026-04-24T10:12", "admin", assigned, "publicó las notas del práctico 1"],
    ["1.er trimestre", "2026-04-23T17:20", "assistant", assigned, "preparó un borrador de calificaciones"],
    ["1.er trimestre", "2026-04-23T09:15", "admin", assigned, "creó el práctico 2"],
    ["1.er trimestre", "2025-04-15T14:30", "admin", assigned, "registró las notas del examen 1"],
  ],
  elena: [
    ["1.er trimestre", "2026-04-20T11:30", "admin", math, "creó el examen 1"],
  ],
};

export function RecentActivity({ role }: { role: WebRole }) {
  const { school, year, term } = useAcademicFilters();
  const [filter, setFilter] = useState<keyof typeof authors>("all");
  const recent = useRecentAudit(school,year,term);
  const events = recent.length ? recent.filter(e => filter === "all" || e.author === filter).slice(0,5).map((e): Event =>
    [term,new Date(Date.parse(e.time) - 4 * 3600000).toISOString().slice(0,16),e.author,e.scope,e.action + " · " + e.status]) : (samples[school] ?? []).filter(([eventTerm, date, author, classroom]) =>
    eventTerm === term && date.startsWith(year.slice(-4)) && (filter === "all" || author === filter) &&
    (role === "admin" || (school === "jose" && year === "Gestión 2026" && classroom === assigned))
  );

  return (
    <section aria-labelledby="activity-title">
      <div className={styles.header}>
        <h2 id="activity-title">Actividad reciente{!recent.length && " · Ejemplos"}</h2>
        {role==="admin" && <Link href="/auditoria">Auditoría de evaluación</Link>}
        <div role="group" aria-label="Filtrar por autor">
          {(["all", "admin", "assistant"] as const).map(key => (
            <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {authors[key]}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.feed} aria-live="polite">
        {events.length ? <ol>
          {events.map(([, date, author, classroom, action],index) => {
            const Icon = author === "admin" ? UserRound : Sparkles;
            return (
              <li key={date + action + classroom + index}>
                <span data-author={author}><Icon size={18} aria-hidden /></span>
                <div><strong>{authors[author]}</strong> {action}<small>{classroom}</small></div>
                <time dateTime={date}>{date.slice(8,10)}/{date.slice(5,7)} · {date.slice(11)}</time>
              </li>
            );
          })}
        </ol> : <p>No hay actividad de prueba para esta selección.</p>}
      </div>
    </section>
  );
}
