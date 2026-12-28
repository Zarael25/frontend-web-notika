export type Block = { code: string; name: string; subjectIds: string[] };
export type Directory = {
  institutionId: string; revision: number; blocks: Block[];
  usedCodes: string[]; subjectsWithClasses: string[];
};

export async function blockDirectory(id: string, update?: Pick<Directory, "revision" | "blocks">): Promise<Directory> {
  const params = new URLSearchParams({ id, resource: "exclusive-blocks" });
  const response = await fetch("/api/institutions?" + params, {
    method: update ? "PUT" : "GET", cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Notika-Client": "web" },
    body: update && JSON.stringify(update),
  });
  if (response.status === 401) window.location.replace("/");
  if (response.status === 400) throw new Error("Revisa los códigos, nombres y materias repetidas.");
  if (response.status === 409) throw new Error("El catálogo cambió o el grupo está en uso. Cierra y vuelve a abrir los grupos.");
  if (!response.ok) throw new Error("No se pudo confirmar la operación. Vuelve a consultar los grupos.");
  const data: Directory = await response.json();
  if (data.institutionId !== id || !Number.isSafeInteger(data.revision) ||
    !Array.isArray(data.blocks) || !Array.isArray(data.usedCodes) || !Array.isArray(data.subjectsWithClasses))
    throw new Error("No se pudo verificar el catálogo.");
  return data;
}
