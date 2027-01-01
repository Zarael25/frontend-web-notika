import { GradeNotices } from "../evaluation/GradeNotices";
import { terms } from "../periods/calendar";
import React from "react";
import Link from "next/link";
import {
  ArrowUpRight, BellRing, BookOpen, ChartColumn, ChevronRight, ClipboardList, ClipboardPlus,
  Clock3, FileUp, GraduationCap, PenLine, Send, UserPlus, Users, type LucideIcon,
} from "lucide-react";
import type { WebAccount } from "@/modules/auth/account";
import { useAcademicFilters } from "@/modules/navigation/AcademicSelector";
import { canVisit, type Section } from "@/modules/navigation/routes";
import { useDisplayName } from "../auth/preferences";
import { Notebook } from "@/shared/ui/Notebook";
import { useClassBook } from "../evaluation/Evaluation";
import { getSummary } from "./summary";
import { RecentActivity } from "./RecentActivity";
import styles from "./dashboard.module.css";

type Entry = { id: string; label: string; section: Section; icon: LucideIcon };
type Metric = Entry & { id: "notices" | keyof NonNullable<ReturnType<typeof getSummary>>; color: string };

const metrics: Metric[] = [
  { id: "students", label: "Estudiantes matriculados", section: "matriculas", icon: Users, color: "cyan" },
  { id: "subjects", label: "Materias asignadas", section: "materias", icon: BookOpen, color: "violet" },
  { id: "groups", label: "Cursos y paralelos", section: "cursos", icon: GraduationCap, color: "lime" },
  { id: "activities", label: "Actividades activas", section: "actividades", icon: ClipboardList, color: "blue" },
  { id: "pending", label: "Calificaciones pendientes", section: "calificaciones", icon: Clock3, color: "amber" },
  { id: "notices", label: "Estudiantes por avisar", section: "notificaciones", icon: BellRing, color: "pink" },
];

const actions: Entry[] = [
  { id: "registrar", label: "Registrar estudiante", section: "estudiantes", icon: UserPlus },
  { id: "registrar", label: "Registrar calificaciones", section: "calificaciones", icon: PenLine },
  { id: "administrar", label: "Administrar actividades", section: "actividades", icon: ClipboardPlus },
  { id: "importar", label: "Importar desde Classroom", section: "importaciones", icon: FileUp },
  { id: "enviar", label: "Enviar notificaciones", section: "notificaciones", icon: Send },
  { id: "generar", label: "Generar reporte", section: "reportes", icon: ChartColumn },
];

export function dashboardDestination(slug: string, action?: string, metric?: string) {
  return actions.find(item => item.section === slug && item.id === action)
    ?? metrics.find(item => item.section === slug && item.id === metric);
}

export function Dashboard({ account }: { account: WebAccount }) {
  const filters = useAcademicFilters();
  const displayName = useDisplayName(account);
  const { current, selected, institution, period, term } = useClassBook();
  const summary = getSummary(account.role, filters, current);
  const admin = account.role === "admin";

  if (!admin && filters.school && !filters.courses) {
    return <section className={styles.empty}><h1>Sin cursos activos asignados</h1><p>Consulta tu asignación con el administrador.</p></section>;
  }
  const assigned = filters.rows[0];
  if (!filters.school) {
    return (
      <section className={styles.empty} role="status">
        <GraduationCap size={36} aria-hidden />
        <h1>{filters.unavailable ? "No se pudo leer el listado" : "Sin instituciones activas"}</h1>
        <p>{filters.unavailable ? "Revisa el almacenamiento del navegador y vuelve a cargar la página." :
          admin ? "Registra una unidad educativa o reactiva una existente para consultar el resumen." :
          "Pide al administrador que revise la asignación de tu clase."}</p>
        {admin && <Link href="/instituciones">Gestionar instituciones</Link>}
      </section>
    );
  }

  return (
    <div className={styles.dashboard}>
      <section className={styles.hero}>
        <div>
          <p>{admin ? "Administrador" : "Asistente"}</p>
          <h1>¡Hola, {displayName}!</h1>
          <span>{filters.schoolName}{!admin && assigned && " · " + filters.subject + " · " + assigned.grade + ".º " + assigned.group + " · " + assigned.shift} · {filters.term}</span>
        </div>
        <Notebook />
      </section>
      <section aria-labelledby="summary-title">
        <div className={styles.heading}>
          <h2 id="summary-title">Resumen académico</h2>
          <small>{admin && current ? "Avisos reales · Otras cifras de prueba" : "Datos de prueba"} · {admin ? filters.schoolName : "Clase asignada"}</small>
        </div>
        <div className={styles.metrics} aria-live="polite" aria-atomic="true">
          {summary ? metrics.map((item,index) => (
            <React.Fragment key={item.id}>
              {index === 3 && <div style={{gridColumn:"1 / -1"}}>{current ? filters.subject + " · " + current.label : "Sin clase seleccionada"}</div>}
              {canVisit(account,item.section) && (item.id!=="notices" || (admin && current)) && (
            <Link key={item.id} href={`/${item.section}?indicador=${item.id}`}>
              <span data-color={item.color}><item.icon size={23} aria-hidden /></span>
              <div><strong>{item.id==="notices" ? current && institution && selected && <GradeNotices mode="counter"
                scope={{id:institution.id,year:period,courseId:current.courseId,subjectId:selected.id,ordinal:terms.findIndex(t=>t===term)+1}}/> : summary[item.id]}</strong>{item.label}</div>
              <ArrowUpRight size={16} aria-hidden />
            </Link>
              )}
            </React.Fragment>
          )) : <p>No hay datos para esta selección.</p>}
        </div>
      </section>
      <section aria-labelledby="actions-title">
        <h2 id="actions-title">Accesos rápidos</h2>
        <div className={styles.actions}>
          {actions.filter(item => canVisit(account, item.section) && (admin || (item.section !== "estudiantes" && item.id !== "enviar"))).map(item => (
            <Link key={item.section} href={`/${item.section}?accion=${item.id}`}>
              <item.icon size={19} aria-hidden />{!admin && item.id === "importar" ? "Consultar Classroom" : !admin && item.section === "calificaciones" && !account.access?.edit ? "Consultar calificaciones" : item.label}<ChevronRight aria-hidden size={16} />
            </Link>
          ))}
        </div>
      </section>
      {canVisit(account, "auditoria") && <RecentActivity role={account.role} />}
    </div>
  );
}
