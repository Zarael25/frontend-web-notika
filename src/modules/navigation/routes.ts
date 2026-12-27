import {
  LayoutDashboard, Presentation, School, CalendarDays, GraduationCap, BookOpen, Users,
  ContactRound, SlidersHorizontal, ClipboardList, TableProperties, Send, Sparkles,
  FileUp, GitCompareArrows, Files, Bell, Megaphone, ChartColumn, Download,
  History, UserCog, Settings, UserRound, type LucideIcon,
} from "lucide-react";
import { defaults } from "@/modules/auth/access";
import type { WebAccount } from "@/modules/auth/account";

export type Route = {
  slug: string;
  title: string;
  group: string;
  icon: LucideIcon;
  classroom?: boolean;
};

export const routes = [
  { slug: "dashboard", title: "Dashboard", group: "Principal", icon: LayoutDashboard, classroom: true },
  { slug: "instituciones", title: "Instituciones", group: "Académico", icon: School },
  { slug: "gestiones", title: "Gestión y trimestres", group: "Académico", icon: CalendarDays },
  { slug: "cursos", title: "Cursos", group: "Académico", icon: GraduationCap },
  { slug: "profesores", title: "Profesores", group: "Académico", icon: Presentation },
  { slug: "materias", title: "Materias", group: "Académico", icon: BookOpen },
  { slug: "estudiantes", title: "Estudiantes", group: "Académico", icon: Users },
  { slug: "matriculas", title: "Matrículas", group: "Académico", icon: ContactRound },
  { slug: "categorias", title: "Categorías", group: "Evaluación", icon: SlidersHorizontal, classroom: true },
  { slug: "actividades", title: "Actividades", group: "Evaluación", icon: ClipboardList, classroom: true },
  { slug: "calificaciones", title: "Calificaciones", group: "Evaluación", icon: TableProperties, classroom: true },
  { slug: "publicaciones", title: "Publicaciones", group: "Evaluación", icon: Send, classroom: true },
  { slug: "luzmin", title: "Luzmin", group: "Automatización", icon: Sparkles },
  { slug: "importaciones", title: "Importaciones", group: "Automatización", icon: FileUp, classroom: true },
  { slug: "comparacion", title: "Comparación", group: "Automatización", icon: GitCompareArrows, classroom: true },
  { slug: "borradores", title: "Revisión de cambios", group: "Automatización", icon: Files, classroom: true },
  { slug: "notificaciones", title: "Notificaciones", group: "Comunicación", icon: Bell, classroom: true },
  { slug: "comunicados", title: "Comunicados", group: "Comunicación", icon: Megaphone, classroom: true },
  { slug: "reportes", title: "Reportes", group: "Reportes", icon: ChartColumn, classroom: true },
  { slug: "exportaciones", title: "Exportaciones", group: "Reportes", icon: Download, classroom: true },
  { slug: "usuarios", title: "Usuarios y permisos", group: "Administración", icon: UserCog },
  { slug: "auditoria", title: "Auditoría", group: "Administración", icon: History, classroom: true },
  { slug: "configuracion", title: "Configuración", group: "Administración", icon: Settings },
  { slug: "perfil", title: "Mi perfil", group: "Cuenta", icon: UserRound },
] as const satisfies readonly Route[];

export type Section = (typeof routes)[number]["slug"];

// Explicit demo grants. New sections are private to the owner until delegated.
const delegated: ReadonlySet<Section> = new Set<Section>([
  "instituciones", "cursos", "materias",
  "estudiantes", "matriculas", "calificaciones",
  "publicaciones", "luzmin", "borradores",
  "notificaciones", "comunicados",
]);

export function canVisit(account: WebAccount, slug: Section) {
  if (account.role === "admin") return true;
  const access = account.access ?? defaults;
  if (account.role !== "assistant" || !access.enabled) return false;
  if (slug === "dashboard" || slug === "perfil") return true;
  if (!access.assigned) return false;
  if (slug === "importaciones" || slug === "comparacion") return access.compare;
  if (slug === "reportes") return access.reports;
  if (slug === "auditoria") return access.audit;
  return delegated.has(slug);
}

export function routeFor(path: string) {
  return routes.find(item => "/" + item.slug === path);
}
