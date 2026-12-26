import type { Access } from "./access";

// Public fixtures for the UI prototype. These roles grant no access to an API.
export type WebRole = "admin" | "assistant";

export const demoAccounts = [
  {
    role: "admin", name: "Álvaro", label: "Administrador",
    username: "admin.demo", password: "notika-admin",
    scope: "Gestión académica, revisión de borradores y publicación de calificaciones. Tú decides cuándo enviar avisos.",
  },
  {
    role: "assistant", name: "Luzmin", label: "Luzmin",
    username: "luzmin.demo", password: "notika-luzmin",
    scope: "Acceso limitado a la clase asignada. El docente decide qué consultas y ajustes puedes preparar. Solo él aprueba cambios y autoriza avisos.",
  },
] as const satisfies readonly {
  role: WebRole; name: string; label: string; username: string; password: string; scope: string;
}[];

export type DemoAccount = (typeof demoAccounts)[number] & { access?: Access };

export function matchAccount(username: string, password: string) {
  return demoAccounts.find(account =>
    account.username === username.trim().toLowerCase() && account.password === password
  );
}
