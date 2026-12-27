import type { Institution } from "./registry";

export type School = Institution & { revision: number; academicYear: number | null };
type Fields = Pick<School, "name" | "sie" | "town" | "department" | "address" | "active" | "logo">;

async function request(path: string, init?: RequestInit) {
  const response = await fetch("/api/institutions" + path, { cache: "no-store", ...init });
  if (response.status === 401) {
    window.location.replace("/");
    throw new Error("La sesión venció.");
  }
  if (response.status === 403) throw new Error("No tienes permiso para esta operación.");
  if (response.status === 409) throw new Error(init?.method === "POST" ?
    "Ya existe una institución con ese código SIE." :
    "El SIE ya está registrado o la ficha cambió. Recarga la página y revisa los datos.");
  if (response.status === 400) throw new Error("Revisa los datos de la institución.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Comprueba la conexión y recarga la página.");
  return response.json();
}

export async function listSchools(): Promise<School[]> {
  const rows: School[] = await request("");
  return rows.map(item => ({ ...item, town: item.town ?? "", color: "cyan" }));
}

export async function saveSchool(fields: Fields, previous: School | null) {
  const { name, sie, department, town, address, active, logo } = fields;
  await request(previous ? "?id=" + previous.id : "", {
    method: previous ? "PUT" : "POST",
    headers: { "X-Notika-Client": "web", "Content-Type": "application/json" },
    body: JSON.stringify({ name, sie, department, town, address, active,
      logo: logo || undefined, revision: previous?.revision }),
  });
}
