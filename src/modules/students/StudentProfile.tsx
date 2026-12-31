import { useEffect, useRef, useState, type FormEvent } from "react";
import { Pencil, X } from "lucide-react";
import { checkIdentity, cleanFields, getProfile, saveProfile, unlinkClassroom, type Account, type Fields, type Profile } from "./account-api";
import styles from "./students.module.css";

type Props = {
  school: string; schoolName: string; rows: Account[]; student?: string;
  unlinked: (row: Account) => void;
  close: () => void; open: (id: string) => void; saved: (profile: Profile) => void;
};

const empty: Fields = { displayName: "", identityNumber: "", hasSingleSurname: false, email: "", mobilePhone: "" };

export function StudentProfile({ school, schoolName, rows, student, close, open, saved, unlinked }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [previous, setPrevious] = useState<Profile>();
  const [fields, setFields] = useState<Fields>(empty);
  const [active, setActive] = useState(true);
  const [step, setStep] = useState<"view" | "edit" | "review" | "unlink">(student ? "view" : "edit");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [match, setMatch] = useState<string>();
  useEffect(() => {
    dialog.current?.showModal();
    if (!student) return;
    let current = true;
    getProfile(school, student).then(data => {
      if (!current) return;
      setPrevious(data); setFields(data); setActive(data.active);
    }).catch(e => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [student, school]);

  const names = rows.filter(row => row.id !== student &&
    row.displayName.localeCompare(fields.displayName.trim(), "es", { sensitivity: "base" }) === 0);
  const ready = !student || !!previous;
  const editing = step === "edit";
  const title = step === "unlink" ? "¿Desvincular de Classroom?" : step === "review" ? "Revisar datos" : !student ? "Registrar estudiante" :
    editing ? "Editar estudiante" : "Ficha del estudiante";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !ready || step === "view") return;
    setBusy(true); setError(""); setMatch(undefined);
    try {
      if (step === "unlink" && previous) {
        unlinked(await unlinkClassroom(school, previous));
      } else if (editing) {
        const data = cleanFields(fields);
        if (data.identityNumber !== previous?.identityNumber) {
          const result = await checkIdentity(school, data.identityNumber);
          if (result.taken) {
            setMatch(result.studentId);
            setError("El carnet ya está registrado. Revisa la ficha antes de continuar.");
            return;
          }
        }
        setFields(data); setStep("review");
      } else {
        saved(await saveProfile(school, fields, active, previous));
      }
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudieron verificar los datos."); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} className={styles.profile} aria-labelledby="student-title"
    onCancel={e => busy ? e.preventDefault() : close()}>
    <form autoComplete="off" onSubmit={submit}>
      <div className={styles.header}><h2 id="student-title">{title}</h2>
        <button type="button" aria-label="Cerrar" disabled={busy} onClick={close}><X size={18} /></button></div>
      <p>{schoolName}{previous && " · " + previous.studentCode}</p>
      {!ready && !error && <p role="status">Cargando ficha…</p>}
      {ready && editing && <fieldset disabled={busy} className={styles.inputs}
        onChange={() => { setError(""); setMatch(undefined); }}>
        <label className={styles.full}>Apellidos y nombres
          <input required autoFocus value={fields.displayName} onChange={e => setFields({ ...fields, displayName: e.target.value })} /></label>
        <label>Carnet de identidad<input required maxLength={100} type="text" value={fields.identityNumber}
          onChange={e => setFields({ ...fields, identityNumber: e.target.value })} /></label>
        <label className={styles.single}><input type="checkbox" checked={fields.hasSingleSurname}
          onChange={e => setFields({ ...fields, hasSingleSurname: e.target.checked })} />Apellido único</label>
        <label>Correo electrónico (opcional)<input type="email" value={fields.email ?? ""}
          onChange={e => setFields({ ...fields, email: e.target.value })} /></label>
        <label>Celular (opcional)<input type="tel" value={fields.mobilePhone ?? ""}
          onChange={e => setFields({ ...fields, mobilePhone: e.target.value })} /></label>
        {!previous && <label className={styles.full}>Estado de cuenta
          <select value={String(active)} onChange={e => setActive(e.target.value === "true")}>
            <option value="true">Activa</option><option value="false">Inactiva</option>
          </select></label>}
      </fieldset>}
      {ready && !editing && <dl className={styles.details}>
        <dt>Apellidos y nombres</dt><dd>{fields.displayName}</dd>
        <dt>Carnet</dt><dd>{fields.identityNumber}</dd>
        <dt>Apellido único</dt><dd>{fields.hasSingleSurname ? "Sí" : "No"}</dd>
        <dt>Correo</dt><dd>{fields.email || "Sin registrar"}</dd>
        <dt>Celular</dt><dd>{fields.mobilePhone || "Sin registrar"}</dd>
        {previous && <><dt>ID de Classroom</dt><dd>{previous.classroomUserId ?? "Sin vincular"}</dd></>}
        <dt>Cuenta</dt><dd>{active ? "Activa" : "Inactiva"}</dd>
      </dl>}
      {step === "unlink" && <p className={styles.warning}>Se quitará el vínculo de esta ficha en todas las clases de Notika. Se conservarán las matrículas, inscripciones y notas. La cuenta de Google seguirá intacta.</p>}
      {!student && <p className={styles.warning}>La contraseña inicial será el carnet. El registro todavía no asigna un curso.</p>}
      {previous && step !== "view" && previous.identityNumber !== fields.identityNumber &&
        <p className={styles.warning}>Cambiar el carnet modifica el usuario de ingreso y conserva la contraseña actual.</p>}
      {step === "review" && names.length > 0 && <p className={styles.warning}>
        Ya existe este nombre en {names.map(row => row.studentCode).join(", ")}. Confirma que corresponde a otra persona.</p>}
      {error && <p role="alert">{error}</p>}
      {match && <button type="button" onClick={() => open(match)}>Ver ficha existente</button>}
      <footer>
        <button type="button" disabled={busy} onClick={() => {
          if (step === "unlink") { setStep("view"); setError(""); return; }
          if (step !== "review") return close();
          setStep("edit"); setError("");
        }}>{step === "review" ? "Corregir" : step === "view" ? "Cerrar" : "Cancelar"}</button>
        {step === "view" && previous?.classroomUserId && <button type="button" onClick={() => setStep("unlink")}>Desvincular de Classroom</button>}
        {ready && (step === "view" ?
          <button type="button" className={styles.primary} onClick={() => setStep("edit")}><Pencil size={16} />Editar</button> :
          <button key={step} type="submit" className={styles.primary} disabled={busy}>
            {busy ? "Procesando…" : step === "unlink" ? "Confirmar desvinculación" : editing ? "Revisar datos" : student ? "Guardar cambios" : "Confirmar registro"}
          </button>)}
      </footer>
    </form>
  </dialog>;
}
