import { delegatedSubject } from "../subjects/catalog";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Pencil, Power, School, Trash2, X } from "lucide-react";
import { saveRegistry, type Institution } from "./registry";
import { coursesFor } from "../courses/catalog";
import styles from "./details.module.css";

type Props = {
  item: Institution;
  admin: boolean;
  close: () => void;
  edit: () => void;
  saved: (message: string) => void;
};

export function InstitutionDetails({ item, admin, close, edit, saved }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"view" | "toggle" | "delete">("view");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const deleting = mode === "delete";
  const toggle = item.active ? "Desactivar" : "Reactivar";
  const action = deleting ? "Eliminar definitivamente" : toggle;
  const assigned = coursesFor(item, "2026").find(row => row.id === "assigned");
  const fields = [
    ["Código SIE", item.sie], ["Departamento", item.department],
    ["Municipio", item.town], ["Dirección", item.address],
    ["Cursos", item.courses], ["Estudiantes", item.students],
  ];

  useEffect(() => { modal.current?.showModal(); }, []);

  function apply() {
    if (!admin || mode === "view" || (deleting && confirmation.trim() !== item.name)) return;
    try {
      saveRegistry(deleting
        ? { kind: "delete", previous: item }
        : { kind: "update", previous: item, item: { ...item, active: !item.active } });
      const result = deleting ? "se eliminó de este navegador" : item.active ? "se desactivó" : "se reactivó";
      modal.current?.close();
      saved(item.name + " " + result + ".");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el cambio.");
    }
  }

  return (
    <dialog ref={modal} onClose={close} className={styles.dialog} aria-labelledby="institution-title">
      <div className={styles.header}>
        {item.logo ? <Image unoptimized src={item.logo} width={52} height={52} alt="Logotipo" /> :
          <span><School size={24} /></span>}
        <div>
          <h2 id="institution-title">{item.name}</h2>
          <p>{item.active ? "Activa" : "Inactiva"} · {admin || !assigned ? "Gestión 2026" :
            delegatedSubject(item)?.name + " · " + assigned.grade + ".º " + assigned.group + " · " + assigned.shift + " · 2026"}</p>
        </div>
        <button aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={20} /></button>
      </div>
      {mode === "view" ? <>
        <dl>{fields.map(([title, value]) => (
          <div key={title}><dt>{title}</dt><dd>{value === "" || value == null ? "Sin registrar" : value}</dd></div>
        ))}</dl>
        {admin && <footer>
          <button className={styles.danger} onClick={() => setMode("delete")}><Trash2 size={17} />Eliminar</button>
          <button onClick={() => setMode("toggle")}><Power size={17} />{toggle}</button>
          <button className={styles.primary} onClick={edit}><Pencil size={17} />Editar</button>
        </footer>}
      </> : admin && <>
        <h3>{deleting ? "¿Eliminar esta institución?" : "¿" + toggle + " esta institución?"}</h3>
        {deleting ? <>
          <p>Se eliminará su ficha de este navegador. Esta acción no se puede deshacer. Para conservar los datos puedes desactivarla.</p>
          <label>Escribe <b>{item.name}</b> para confirmar
            <input autoComplete="off" value={confirmation} onChange={e => setConfirmation(e.target.value)} />
          </label>
        </> : <p>{item.active
          ? "La institución seguirá en el listado de inactivas con todos sus datos. Puedes reactivarla cuando quieras."
          : "La institución volverá al listado de activas con todos sus datos."}</p>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button onClick={() => { setMode("view"); setError(""); setConfirmation(""); }}>Cancelar</button>
          <button disabled={deleting && confirmation.trim() !== item.name} onClick={apply}
            className={deleting ? styles.remove : styles.primary}>{action}</button>
        </footer>
      </>}
    </dialog>
  );
}
