"use client";

import Link from "next/link";
import { BellOff } from "lucide-react";
import { Dashboard, dashboardDestination } from "@/modules/dashboard/Dashboard";
import { useSession } from "@/modules/auth/session";
import { Institutions } from "@/modules/institutions/Institutions";
import { Periods } from "@/modules/periods/Periods";
import { Teachers } from "../teachers/Teachers";
import { Courses } from "@/modules/courses/Courses";
import { Subjects } from "@/modules/subjects/Subjects";
import { Students } from "@/modules/students/Students";
import { Enrollments } from "@/modules/enrollments/Enrollments";
import { Profile, GeneralSettings, AssistantScope } from "../auth/Profile";
import { Users } from "../auth/Users";
import { AnnualCategories } from "../evaluation/AnnualCategories";
import { Evaluation } from "../evaluation/Evaluation";
import { canVisit, routes } from "./routes";
import styles from "./panel.module.css";

export function PanelContent({ slug, action, metric }: { slug: string; action?: string; metric?: string }) {
  const account = useSession();
  const current = routes.find(item => item.slug === slug);
  if (!account || !current || !canVisit(account, current.slug)) return null;

  if (slug === "perfil") return <Profile account={account} />;
  if (slug === "configuracion") return <GeneralSettings />;
  if (slug === "luzmin") return <AssistantScope admin={account.role === "admin"} />;
  if (slug === "usuarios") return <Users />;
  if (slug === "dashboard") return <Dashboard account={account} />;
  if (slug === "categorias") return <AnnualCategories />;
  if (slug === "auditoria" || slug === "reportes" || slug === "exportaciones" || slug === "comunicados" || (slug === "notificaciones" && action !== "cuenta") || slug === "actividades" || slug === "calificaciones" || slug === "publicaciones" || slug === "importaciones" || slug === "comparacion" || slug === "borradores") {
    return <Evaluation editable={account.role === "admin" || !!account.access?.edit} page={slug} action={action} metric={metric} admin={account.role === "admin"} />;
  }
  if (slug === "instituciones") return <Institutions role={account.role} />;
  if (slug === "gestiones") return <Periods role={account.role} />;
  if (slug === "cursos") return <Courses role={account.role} />;
  if (slug === "profesores") return <Teachers />;
  if (slug === "materias") return <Subjects role={account.role} />;
  if (slug === "matriculas") return <Enrollments role={account.role} />;
  if (slug === "estudiantes") return <Students role={account.role} register={action === "registrar"} />;

  const destination = dashboardDestination(slug, action, metric);
  const notices = slug === "notificaciones" && !destination;
  return (
    <section className={styles.placeholder}>
      <div>{notices ? <BellOff size={32} /> : <current.icon size={32} />}</div>
      <h1>{destination?.label ?? current.title}</h1>
      <strong>{notices ? "No tienes notificaciones" : "Próximamente"}</strong>
      <p>{notices ? "Aquí aparecerán las novedades de tu cuenta." :
        slug === "notificaciones" && action === "enviar" ? "No se ha enviado ningún aviso." :
        "Esta sección todavía está en desarrollo."}</p>
      <Link href="/dashboard">Volver al dashboard</Link>
    </section>
  );
}
