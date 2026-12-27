import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CalendarDays, Check, CircleCheck, LockKeyhole, Plus, Smartphone, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import type { Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { loadCalendar } from "./api";
import { calendarFor, orderedYears, terms } from "./calendar";
import styles from "./periods.module.css";

export function Periods({ role }: { role: WebRole }) {
  const { institution, unavailable, courses } = useAcademicFilters();
  if (institution && role === "assistant" && !courses) {
    return <section className={styles.card}><h1>Sin cursos activos asignados</h1></section>;
  }
  if (!institution) return (
    <section className={styles.card}>
      <h1>Gestión y trimestres</h1>
      <p>{unavailable ? "No se pudo leer el listado de instituciones." : "Sin instituciones activas para configurar."}</p>
      {role === "admin" && <Link href="/instituciones">Gestionar instituciones</Link>}
    </section>
  );
  return <Settings key={institution.id} item={institution} role={role} />;
}

function Settings({ item, role }: { item: Institution; role: WebRole }) {
  const { updateCalendar } = useAcademicFilters();
  const calendar = calendarFor(item);
  const admin = role === "admin";
  const years = orderedYears(calendar);
  const current = calendar.active;
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ year: string; term: number } | null>(null);
  const year = draft?.year ?? current;
  const term = draft?.term ?? calendar.years[year];
  const [dialog, setDialog] = useState<"create" | "apply">("create");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const modal = useRef<HTMLDialogElement>(null);

  const dirty = year !== calendar.active || term !== calendar.years[calendar.active];

  function choose(year: string, term: number) {
    setNotice("");
    setDraft({ year, term });
  }

  function open(mode: "create" | "apply") {
    modal.current?.querySelector("form")?.reset();

    setError("");
    setDialog(mode);
    modal.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!admin || busy) return;
    const create = dialog === "create";
    const target = create ? String(new FormData(event.currentTarget).get("year") ?? "").trim() : year;
    if (!/^[1-9]\d{3}$/.test(target)) return setError("Escribe un año de cuatro cifras.");
    if (create && calendar.years[target]) return setError("Esta gestión ya existe en la institución.");
    setBusy(true);
    try {
      const next = await loadCalendar(item.id, create ? { academicYear: Number(target) } :
        { academicYear: Number(target), ordinal: term, revision: calendar.revision });
      updateCalendar(next);
      setDraft(create && current ? { year: target, term: next.years[target] } : null);
      setNotice(!create ? "Se actualizó el periodo vigente." : current ?
        "Gestión " + target + " creada. El periodo vigente se mantiene hasta que confirmes el cambio." :
        "Gestión " + target + " creada. El primer trimestre ya está vigente.");
      modal.current?.close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el periodo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div><h1>Gestión y trimestres</h1><p>{item.name}</p></div>
        {admin && <button className={styles.primary} onClick={() => open("create")}><Plus size={18} />Nueva gestión</button>}
      </div>
      {current && <div className={styles.banner}>
        <span><CalendarDays size={24} /></span>
        <div><small>Periodo vigente</small>
          <h2>Gestión {current} · {terms[calendar.years[current] - 1]}</h2>
        </div>
      </div>}
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      {!current ? (
        <div className={styles.card}>
          <h2>Sin gestiones registradas</h2>
          <p>Crea la primera gestión para habilitar el primer trimestre. El segundo y el tercero quedarán bloqueados para los estudiantes.</p>
        </div>
      ) :
        <div className={styles.card}>
          <div className={styles.header}>
            <h2>Periodo de inicio</h2>
            <select aria-label="Gestión a configurar" value={year} disabled={!admin}
              onChange={e => choose(e.target.value, calendar.years[e.target.value])}>
              {years.map(value => <option key={value} value={value}>Gestión {value}{calendar.active === value ? " · Vigente" : ""}</option>)}
            </select>
          </div>
          <p>Elige el trimestre de inicio. Los cambios se aplican después de confirmarlos.</p>
          <div className={styles.terms} role="group" aria-label="Trimestre de inicio">
            {terms.map((label, index) => {
              const selected = term === index + 1;
              return (
                <button key={label} disabled={!admin} aria-pressed={selected} onClick={() => choose(year, index + 1)}>
                  <span>{index + 1}</span>{label}{selected && <CircleCheck size={20} aria-hidden />}
                </button>
              );
            })}
          </div>
          <div className={styles.preview}>
            <h3><Smartphone size={19} />Vista previa del estudiante · {year}</h3>
            <ul>{terms.map((label, index) => {
              const Icon = index >= term ? LockKeyhole : index === term - 1 ? Smartphone : Check;
              return <li key={label} data-current={term === index + 1}>
                <span>{label}</span><b><Icon size={15} />{index >= term ? "Bloqueado" : index === term - 1 ? "Inicio" : "Disponible"}</b>
              </li>;
            })}</ul>
          </div>
          <footer>
            <p>Los estudiantes podrán consultar el trimestre de inicio y los anteriores de la gestión vigente.</p>
            {dirty && <button onClick={() => { setDraft(null); setNotice(""); }}>Cancelar</button>}
            <button className={styles.primary} disabled={!dirty || !admin} onClick={() => open("apply")}>Establecer periodo vigente</button>
          </footer>
        </div>}
      <dialog onCancel={event => { if (busy) event.preventDefault(); }} ref={modal} aria-labelledby="period-title">
        <form onSubmit={submit} key={dialog}>
          <div className={styles.header}>
            <h2 id="period-title">{dialog === "create" ? "Nueva gestión" : "¿Cambiar el periodo vigente?"}</h2>
            <button type="button" disabled={busy} aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={19} /></button>
          </div>
          {dialog === "create" ? <>
            <label>Año de gestión<input name="year" inputMode="numeric" maxLength={4} required placeholder="Ej. 2027" onChange={() => setError("")} /></label>
            <p>Se crearán tres trimestres para {item.name}. {current ? "La gestión vigente se mantendrá hasta que decidas cambiarla." : "El primer trimestre quedará vigente automáticamente."}</p>
          </> : <>
            <p>{item.name} pasará de {calendar.active} · {terms[calendar.years[calendar.active] - 1]} a <b>{year} · {terms[term - 1]}</b>.</p>
            <p>Los trimestres posteriores quedarán bloqueados para los estudiantes. Las notas se conservarán.</p>
          </>}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" disabled={busy} onClick={() => modal.current?.close()}>Cancelar</button>
            <button disabled={busy} className={styles.primary}>{busy ? "Guardando…" : dialog === "create" ? "Crear gestión" : "Confirmar cambio"}</button>
          </footer>
        </form>
      </dialog>
    </section>
  );
}
