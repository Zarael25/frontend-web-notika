import type { Access } from "./access";

export type WebRole = "admin" | "assistant";

export const webRoles = {
  owner: {
    role: "admin", label: "Administrador",
    scope: "Gestión académica, revisión de borradores y publicación de calificaciones. Tú decides cuándo enviar avisos.",
  },
  assistant: {
    role: "assistant", label: "Luzmin",
    scope: "Acceso limitado a la clase asignada. El docente decide qué consultas y ajustes puedes preparar. Solo él aprueba cambios y autoriza avisos.",
  },
} as const;

export type WebAccount = {
  role: WebRole;
  name: string;
  label: string;
  scope: string;
  expiresAt: string;
  access?: Access;
};
