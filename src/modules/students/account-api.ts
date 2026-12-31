export type Account = {
  classroomLinked: boolean;
  id: string; hasSingleSurname: boolean; studentCode: string; displayName: string; active: boolean; revision: number;
};

async function send(id: string, method: string, student?: string, body?: object, resource = "students") {
  const params = new URLSearchParams({ id, resource });
  if (student) params.set("student", student);
  const response = await fetch("/api/institutions?" + params, {
    method, cache: "no-store", headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: body && JSON.stringify(body),
  }).catch(() => { throw new Error("Sin conexión. Actualiza la lista antes de reintentar."); });
  if (response.status === 401) window.location.replace("/");
  if (response.status === 400) throw new Error("Revisa los datos ingresados, incluido el correo y el celular.");
  if (response.status === 404) throw new Error("Ficha o institución no disponible. Actualiza la lista.");
  if (response.status === 409 && resource === "student-profile")
    throw new Error(method === "POST" ? "El carnet ya está registrado." : "El carnet ya está registrado o la ficha cambió. Vuelve a abrirla.");
  if (response.status === 409) throw new Error("La cuenta cambió. Cierra esta ventana y actualiza la lista.");
  if (response.status === 429) throw new Error("Demasiadas solicitudes. Espera un momento.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Actualiza la lista.");
  return response.json();
}

function valid(row: Account) {
  return row && typeof row.classroomLinked === "boolean" && /^[a-f0-9]{24}$/.test(row.id) && /^EST-\d+$/.test(row.studentCode) &&
    typeof row.displayName === "string" && typeof row.active === "boolean" &&
    Number.isSafeInteger(row.revision) && row.revision > 0;
}

export async function listAccounts(id: string): Promise<Account[]> {
  const rows = await send(id, "GET");
  if (!Array.isArray(rows) || !rows.every(valid)) throw new Error("No se pudo verificar la lista.");
  return rows;
}

export async function updateAccount(id: string, row: Account, password?: string): Promise<Account> {
  const revision = row.revision;
  const saved = password === undefined
    ? await send(id, "PATCH", row.id, { revision, active: !row.active })
    : await send(id, "PUT", row.id, { revision, password });
  if (!valid(saved) || saved.id !== row.id || saved.revision !== revision + 1 ||
      saved.active !== (password === undefined ? !row.active : row.active))
    throw new Error("Actualiza la lista para verificar el cambio.");
  return saved;
}

export type Profile = Account & { classroomUserId?: string; identityNumber: string; email?: string; mobilePhone?: string };
export type Fields = Pick<Profile, "identityNumber" | "displayName" | "hasSingleSurname" | "email" | "mobilePhone">;

function profile(data: Profile, student?: string) {
  if (!valid(data) || !!data.classroomLinked !== !!data.classroomUserId || (student && student !== data.id) || typeof data.hasSingleSurname !== "boolean" ||
      typeof data.identityNumber !== "string" || !data.identityNumber.trim() ||
      [data.email, data.mobilePhone].some(value => value !== undefined && typeof value !== "string"))
    throw new Error("No se pudo verificar la ficha.");
  return data;
}

export async function unlinkClassroom(school: string, previous: Profile): Promise<Account> {
  if (!previous.classroomUserId) throw new Error("La ficha ya está sin vincular.");
  const saved = await send(school, "PATCH", previous.id, {
    revision: previous.revision, classroomUserId: previous.classroomUserId, confirmed: true,
  }, "student-classroom");
  if (!valid(saved) || saved.id !== previous.id || saved.studentCode !== previous.studentCode ||
      saved.revision !== previous.revision + 1 || saved.classroomLinked !== false)
    throw new Error("Actualiza la lista para verificar la desvinculación.");
  return saved;
}

export async function getProfile(school: string, student: string) {
  return profile(await send(school, "GET", student, undefined, "student-profile"), student);
}

export async function checkIdentity(school: string, number: string): Promise<{ taken: boolean; studentId?: string }> {
  const result = await send(school, "POST", undefined, { identityNumber: number.trim() }, "student-check");
  if (typeof result?.taken !== "boolean" || (result.studentId !== undefined &&
      (!result.taken || !/^[a-f0-9]{24}$/.test(result.studentId)))) throw new Error("No se pudo comprobar el carnet.");
  return result;
}

export function cleanFields(input: Fields): Fields {
  const displayName = input.displayName.trim();
  const identityNumber = input.identityNumber.trim();
  const email = input.email?.trim() ?? "";
  const mobilePhone = input.mobilePhone?.trim() ?? "";
  if (!displayName || !identityNumber) throw new Error("Completa los apellidos y nombres y el carnet.");
  if (identityNumber.length > 100) throw new Error("El carnet admite hasta 100 caracteres.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Revisa el correo electrónico.");
  if (mobilePhone && !/^\+?[0-9]{7,15}$/.test(mobilePhone)) throw new Error("El celular debe tener entre 7 y 15 dígitos y puede comenzar con +.");
  return { displayName, identityNumber, hasSingleSurname: input.hasSingleSurname, email, mobilePhone };
}

export async function saveProfile(school: string, input: Fields, active: boolean, previous?: Profile) {
  const fields = cleanFields(input);
  const body = previous ? { ...fields, revision: previous.revision } : { ...fields, active };
  const saved = profile(await send(school, previous ? "PATCH" : "POST", previous?.id, body, "student-profile"), previous?.id);
  if (previous && saved.studentCode !== previous.studentCode) throw new Error("Verifica el código de la ficha.");
  return saved;
}
