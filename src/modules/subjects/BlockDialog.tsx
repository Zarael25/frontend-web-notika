import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { blockDirectory, type Block, type Directory } from "./blocks";
import { normalizeName, type Subject } from "./catalog";
import styles from "./subjects.module.css";

export function BlockDialog({ school, subjects, close }: {
  school: string; subjects: Subject[]; close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<Directory>();
  const [draft, setDraft] = useState<Block>();
  const [original, setOriginal] = useState<Block>();
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let live = true;
    dialog.current?.showModal();
    blockDirectory(school).then(rows => {
      if (live) setData(rows);
    }).catch(() => { if (live) setError("No se pudieron consultar los grupos. Vuelve a intentarlo."); });
    return () => { live = false; };
  }, [school]);

  function edit(block?: Block, remove = false) {
    setOriginal(block);
    setDraft(block ?? { name: "", code: "", subjectIds: [] });
    setRemoving(remove);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data || !draft || busy) return;
    const others = data.blocks.filter(row => row !== original);
    if (!removing && others.some(row => row.code === draft.code || normalizeName(row.name) === normalizeName(draft.name))) {
      setError("Ya hay un grupo con ese nombre o código.");
      return;
    }
    const blocks = removing ? others : original ? data.blocks.map(row => row === original ? draft : row) : [...others, draft];
    setBusy(true);
    setError("");
    try {
      setData(await blockDirectory(school, { revision: data.revision, blocks }));
      setNotice(draft.name + (removing ? " · Grupo eliminado" : " · Grupo guardado"));
      setDraft(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Revisa la conexión.");
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} aria-labelledby="blocks-title" onCancel={e => busy ? e.preventDefault() : close()}>
    <div className={styles.header}>
      <h2 id="blocks-title">Grupos excluyentes</h2>
      <button disabled={busy} aria-label="Cerrar" onClick={close}><X size={18} /></button>
    </div>
    <p>Por gestión, cada estudiante puede tener una sola matrícula activa dentro de cada grupo de esta institución.</p>
    {notice && <p role="status">{notice}</p>}
    {!data && !error && <p>Cargando grupos…</p>}
    {data && !draft && <>
      <button className={styles.primary + " " + styles.newGroup} onClick={() => edit()}><Plus size={16} />Nuevo grupo</button>
      {!data.blocks.length && <p>Aún no hay grupos. Puedes reunir, por ejemplo, Diseño Gráfico, Sistemas y Electrónica.</p>}
      {data.blocks.map(row => <section key={row.code} className={styles.assignment}>
        <div className={styles.header}><h3>{row.name}</h3><small>{row.code}</small></div>
        <div className={styles.tags}>
          {row.subjectIds.map(id => <span key={id}>{subjects.find(s => s.id === id)?.name ?? "Actualiza el catálogo"}</span>)}
          {!row.subjectIds.length && <p>Sin materias asignadas</p>}
        </div>
        <div className={styles.actions}>
          <button onClick={() => edit(row)}>Editar</button>
          {data.usedCodes.includes(row.code) ? <small>En uso por clases</small> :
            <button onClick={() => edit(row, true)}>Eliminar</button>}
        </div>
      </section>)}
    </>}
    {data && draft && <form onSubmit={submit} className={styles.assignment}>
      {removing ? <p>¿Eliminar el grupo <strong>{draft.name}</strong>? Sus materias se conservarán sin grupo.</p> : <>
        <h3>{original ? "Editar grupo" : "Nuevo grupo"}</h3>
        <label className={styles.field}>Nombre
          <input required maxLength={120} placeholder="Técnica" value={draft.name}
            onChange={e => setDraft({ ...draft, name: e.target.value })} />
        </label>
        <label className={styles.field}>Código permanente
          <input required readOnly={!!original} maxLength={64} placeholder="TEC" value={draft.code}
            pattern="[A-Z0-9][A-Z0-9_\x2D]*" title="Usa letras A-Z, números, guion o guion bajo."
            onChange={e => setDraft({ ...draft, code: e.target.value.toUpperCase() })} />
        </label>
        <fieldset><legend>Materias · {draft.subjectIds.length} seleccionadas</legend>
          {!subjects.length && <p>Podrás añadir materias cuando las registres.</p>}
          {subjects.map(s => {
            const other = data.blocks.find(row => row !== original && row.subjectIds.includes(s.id));
            const checked = draft.subjectIds.includes(s.id);
            const disabled = !!other || (!s.active && !original?.subjectIds.includes(s.id));
            return <label key={s.id}>
              <input type="checkbox" checked={checked} disabled={disabled} onChange={e => setDraft({
                ...draft, subjectIds: e.target.checked ? [...draft.subjectIds, s.id] : draft.subjectIds.filter(id => id !== s.id),
              })} />
              <span>{s.name}{!s.active && " · Inactiva"}{other && " · " + other.name}
                {data.subjectsWithClasses.includes(s.id) && " · Con clases"}</span>
            </label>;
          })}
        </fieldset>
        <p>Los cambios solo se aplican a clases nuevas. Las clases y matrículas existentes conservan su grupo original.</p>
      </>}
      <footer>
        <button type="button" disabled={busy} onClick={() => {setDraft(undefined); setError("");}}>Cancelar</button>
        <button className={styles.primary} disabled={busy}>{busy ? "Guardando…" : removing ? "Eliminar grupo" : "Guardar grupo"}</button>
      </footer>
    </form>}
    {error && <p role="alert">{error}</p>}
  </dialog>;
}
