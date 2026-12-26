export const grants = {
  enabled: "Permitir el inicio de sesión web",
  assigned: "Habilitar la clase asignada",
  compare: "Consultar importaciones y comparar Classroom",
  edit: "Preparar ajustes y registrar el motivo",
  reports: "Consultar reportes de la clase",
  audit: "Consultar la auditoría de la clase",
};
export type Access = Record<keyof typeof grants,boolean>;
export const defaults: Access = { enabled:true, assigned:true, compare:true, edit:true, reports:true, audit:true };
const storageKey = "notika.demo.assistant-access";
let memory = defaults;
let memoryOnly = false;

// Only the demo tab uses these settings. The API must authorize production requests.
export function readAccess(): Access {
  if (memoryOnly) return memory;
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return defaults;
    const data = JSON.parse(saved);
    return Object.fromEntries(Object.keys(defaults).map(key => [key,data?.[key] === true])) as Access;
  } catch { return memory; }
}

export function saveAccess(access: Access) {
  memory = access;
  try { sessionStorage.setItem(storageKey,JSON.stringify(access)); }
  catch { memoryOnly = true; return false; }
  return true;
}
