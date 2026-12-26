// Public fixtures for the UI prototype. These roles grant no access to an API.
export const demoAccounts = [
  {
    role: "admin", name: "Álvaro", label: "Administrador",
    username: "admin.demo", password: "notika-admin",
    scope: "Gestión académica, revisión de borradores y publicación de calificaciones. Tú decides cuándo enviar avisos.",
  },
  {
    role: "assistant", name: "Luzmin", label: "Luzmin",
    username: "luzmin.demo", password: "notika-luzmin",
    scope: "Comparación de calificaciones y preparación de borradores. Solo el administrador puede aprobar cambios, publicar y enviar avisos.",
  },
] as const;

export type DemoAccount = (typeof demoAccounts)[number];

export function matchAccount(username: string, password: string) {
  return demoAccounts.find(account =>
    account.username === username.trim().toLowerCase() && account.password === password
  );
}
