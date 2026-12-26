import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CalendarDays, Check, CircleCheck, LockKeyhole, Plus, Smartphone, X } from "lucide-react";
import type { WebRole } from "../auth/account";
import { saveRegistry, type Institution } from "../institutions/registry";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { calendarFor, orderedYears, terms, type Calendar } from "./calendar";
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
  const calendar = calendarFor(item);
  const admin = role === "admin";
  const years = admin ? orderedYears(calendar) : ["2026"];
  const current = admin ? calendar.active : "2026";
  const canChange = admin;
  const [draft, setDraft] = useState<{ year: string; term: number } | null>(null);
  const year = draft?.year ?? current;
  const term = draft?.term ?? calendar.years[year];
  const [dialog, setDialog] = useState<"create" | "apply">("create");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const modal = useRef<HTMLDialogElement>(null);
  const [snapshot, setSnapshot] = useState(item);
  const dirty = year !== calendar.active || term !== calendar.years[calendar.active];

  function choose(year: string, term: number) {
    setNotice("");
    setDraft({ year, term });
  }

  function open(mode: "create" | "apply") {
    modal.current?.querySelector("form")?.reset();
    setSnapshot(item);
    setError("");
    setDialog(mode);
    modal.current?.showModal();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canChange || (!admin && (dialog === "create" || year !== "2026"))) return;
    const create = dialog === "create";
    const target = create ? String(new FormData(event.currentTarget).get("year") ?? "").trim() : year;
    if (!/^[1-9]\d{3}$/.test(target)) return setError("Escribe un año de cuatro cifras.");
    if (create && calendar.years[target]) return setError("Esta gestión ya existe en la institución.");
    const next: Calendar = {
      active: create ? calendar.active : target,
      years: { ...calendar.years, [target]: create ? 1 : term },
    };
    try {
      saveRegistry({ kind: "update", previous: snapshot, item: { ...snapshot, calendar: next } });
      setDraft(create ? { year: target, term: 1 } : null);
      setNotice(create ? "Gestión " + target + " creada. Para activarla, confirma el periodo vigente." :
        "Se guardó el periodo vigente en este navegador.");
      modal.current?.close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar el periodo.");
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.header}>
        <div><h1>Gestión y trimestres</h1><p>{item.name} · Configuración local de prueba</p></div>
        {admin && <button className={styles.primary} onClick={() => open("create")}><Plus size={18} />Nueva gestión</button>}
      </div>
      <div className={styles.banner}>
        <span><CalendarDays size={24} /></span>
        <div><small>{canChange ? "Periodo vigente" : "Gestión asignada sin vigencia"}</small>
          <h2>Gestión {current} · {terms[calendar.years[current] - 1]}</h2>
        </div>
      </div>
      {notice && <p role="status" className={styles.notice}>{notice}</p>}
      {!canChange ? <p>Tu asignación corresponde a 2026. Solo el administrador puede activar esa gestión.</p> :
        <div className={styles.card}>
          <div className={styles.header}>
            <h2>Periodo de inicio</h2>
            <select aria-label="Gestión a configurar" value={year} disabled={!admin}
              onChange={e => choose(e.target.value, calendar.years[e.target.value])}>
              {years.map(value => <option key={value} value={value}>Gestión {value}{calendar.active === value ? " · Vigente" : ""}</option>)}
            </select>
          </div>
          <p>Elige el trimestre que se abriría primero en la app estudiantil.</p>
          <div className={styles.terms} role="group" aria-label="Trimestre de inicio">
            {terms.map((label, index) => {
              const selected = term === index + 1;
              return (
                <button key={label} aria-pressed={selected} onClick={() => choose(year, index + 1)}>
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
            <p>Solo se guarda en este navegador. La app móvil sigue sin conexión a la API.</p>
            {dirty && <button onClick={() => { setDraft(null); setNotice(""); }}>Cancelar</button>}
            <button className={styles.primary} disabled={!dirty} onClick={() => open("apply")}>Establecer periodo vigente</button>
          </footer>
        </div>}
      <dialog ref={modal} aria-labelledby="period-title">
        <form onSubmit={submit} key={dialog}>
          <div className={styles.header}>
            <h2 id="period-title">{dialog === "create" ? "Nueva gestión" : "¿Cambiar el periodo vigente?"}</h2>
            <button type="button" aria-label="Cerrar" onClick={() => modal.current?.close()}><X size={19} /></button>
          </div>
          {dialog === "create" ? <>
            <label>Año de gestión<input name="year" inputMode="numeric" maxLength={4} required placeholder="Ej. 2027" onChange={() => setError("")} /></label>
            <p>Se crearán tres trimestres para {item.name}. La gestión vigente se mantendrá hasta que decidas cambiarla.</p>
          </> : <>
            <p>{item.name} pasará de {calendar.active} · {terms[calendar.years[calendar.active] - 1]} a <b>{year} · {terms[term - 1]}</b>.</p>
            <p>Los trimestres posteriores quedarán bloqueados en la vista previa. Las notas se conservarán.</p>
          </>}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={() => modal.current?.close()}>Cancelar</button>
            <button className={styles.primary}>{dialog === "create" ? "Crear gestión" : "Confirmar cambio"}</button>
          </footer>
        </form>
      </dialog>
    </section>
  );
}
