import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Pencil, Power, School, X } from "lucide-react";
import { saveSchool, type School as Institution } from "./api";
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
  const [mode, setMode] = useState<"view" | "toggle">("view");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const toggle = item.active ? "Desactivar" : "Reactivar";
  const fields = [
    ["Código SIE", item.sie], ["Departamento", item.department],
    ["Municipio", item.town], ["Dirección", item.address],
    ["Cursos", item.courses], ["Estudiantes", item.students],
  ];

  useEffect(() => { modal.current?.showModal(); }, []);

  async function apply() {
    if (!admin || mode === "view" || busy) return;
    setBusy(true);
    try {
      await saveSchool({ ...item, active: !item.active }, item);
      const result = item.active ? "se desactivó" : "se reactivó";
      modal.current?.close();
      saved(item.name + " " + result + ".");
    } catch (cause) {
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el cambio.");
    }
  }

  return (
    <dialog ref={modal} onCancel={e => { if (busy) e.preventDefault(); }} onClose={close} className={styles.dialog} aria-labelledby="institution-title">
      <div className={styles.header}>
        {item.logo ? <Image unoptimized src={item.logo} width={52} height={52} alt="Logotipo" /> :
          <span><School size={24} /></span>}
        <div>
          <h2 id="institution-title">{item.name}</h2>
          <p>{item.active ? "Activa" : "Inactiva"} · {item.academicYear ? "Gestión " + item.academicYear : "Gestión sin configurar"}</p>
        </div>
        <button disabled={busy} aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={20} /></button>
      </div>
      {mode === "view" ? <>
        <dl>{fields.map(([title, value]) => (
          <div key={title}><dt>{title}</dt><dd>{value === "" || value == null ? "Sin registrar" : value}</dd></div>
        ))}</dl>
        {admin && <footer>
          <button onClick={() => setMode("toggle")}><Power size={17} />{toggle}</button>
          <button className={styles.primary} onClick={edit}><Pencil size={17} />Editar</button>
        </footer>}
      </> : admin && <>
        <h3>¿{toggle} esta institución?</h3>
        <p>{item.active
          ? "La institución seguirá en el listado de inactivas con todos sus datos. Puedes reactivarla cuando quieras."
          : "La institución volverá al listado de activas con todos sus datos."}</p>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button disabled={busy} onClick={() => { setMode("view"); setError("");  }}>Cancelar</button>
          <button disabled={busy} onClick={apply}
            className={styles.primary}>{toggle}</button>
        </footer>
      </>}
    </dialog>
  );
}
