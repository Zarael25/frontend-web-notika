import { delegatedSubject } from "../subjects/catalog";
import { useState } from "react";
import { Settings2, Eye, ListFilter, Plus, School, Search, SearchX, X } from "lucide-react";
import type { WebRole } from "@/modules/auth/account";
import Image from "next/image";
import { useRegistry } from "./useRegistry";
import { coursesFor } from "../courses/catalog";
import { assignedSchoolId, type Institution } from "./registry";
import { RegisterInstitution } from "./RegisterInstitution";
import { InstitutionDetails } from "./InstitutionDetails";
import styles from "./institutions.module.css";

function normalize(text: string) {
  return text.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function Institutions({ role }: { role: WebRole }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [selected, setSelected] = useState<Institution | null>(null);
  const admin = role === "admin";
  const entries = useRegistry();
  const [form, setForm] = useState<{ initial: Institution | null } | null>(null);
  const [notice, setNotice] = useState("");
  const available = admin ? entries ?? [] : (entries ?? [])
    .filter(item => item.id === assignedSchoolId && delegatedSubject(item) && coursesFor(item, "2026").some(row => row.active && row.id === "assigned"))
    .map(item => ({ ...item, courses: 1, students: 32 }));
  const results = available.filter(item =>
    (status === "all" || item.active === (status === "active")) &&
    normalize(item.name + " " + item.town).includes(normalize(query))
  );

  function finish(message: string) {
    setSelected(null);
    setForm(null);
    setNotice(message);
  }

  return (
    <>
      {selected && <InstitutionDetails item={selected} admin={admin} close={() => setSelected(null)}
        edit={() => { setForm({ initial: selected }); setSelected(null); }} saved={finish} />}
      {admin && form && <RegisterInstitution initial={form.initial} close={() => setForm(null)} saved={name => {
        setQuery("");
        setStatus("all");
        finish(name + " se guardó en este navegador.");
      }} />}
      <section className={styles.page}>
        <header>
          <div>
            <h1>Unidades educativas</h1>
            <p>{admin ? "Todas tus instituciones" : "Solo tus clases asignadas"} · Gestión 2026 · Datos de prueba</p>
          </div>
          {admin && <button className={styles.primary} onClick={() => { setNotice(""); setForm({ initial: null }); }}>
            <Plus size={19} aria-hidden />Nueva institución
          </button>}
        </header>
        {entries === null && <p role="alert">No se pudieron leer las instituciones locales.</p>}
        {notice && <div role="status" className={styles.notice}>{notice}<button aria-label="Ocultar confirmación" onClick={() => setNotice("")}><X size={16} /></button></div>}
        <div className={styles.card}>
          <div className={styles.tools}>
            <label>
              <Search size={18} aria-hidden />
              <input type="search" aria-label="Buscar por institución o municipio" placeholder="Buscar por institución o municipio"
                value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            <label>
              <ListFilter size={18} aria-hidden />
              <select aria-label="Estado" value={status} onChange={e => setStatus(e.target.value)}>
                <option value="all">Todos los estados</option>
                <option value="active">Activas</option>
                <option value="inactive">Inactivas</option>
              </select>
            </label>
          </div>
          {results.length ? (
            <table aria-label="Instituciones">
              <thead><tr>{["Institución", "Cursos", "Estudiantes", "Estado", "Acciones"].map(title =>
                <th key={title} scope="col">{title}</th>)}</tr></thead>
              <tbody>{results.map(item => (
                <tr key={item.id}>
                  <th scope="row"><div className={styles.name}>
                    {item.logo ? <Image src={item.logo} unoptimized width={42} height={42} alt="" /> : <span data-color={item.color}><School size={22} aria-hidden /></span>}
                    <div>{item.name}<small>{item.town || item.department}</small></div>
                  </div></th>
                  <td><span>Cursos</span>{item.courses}</td>
                  <td><span>Estudiantes</span>{item.students}</td>
                  <td><strong data-active={item.active}>{item.active ? "Activa" : "Inactiva"}</strong></td>
                  <td><button onClick={() => setSelected(item)} aria-label={(admin ? "Administrar " : "Ver información de ") + item.name}>
                    {admin ? <><Settings2 size={19} aria-hidden />Gestionar</> : <><Eye size={19} aria-hidden />Ver</>}
                  </button></td>
                </tr>
              ))}</tbody>
            </table>
          ) : (
            <div className={styles.empty}>
              <SearchX size={32} aria-hidden />
              <h2>{available.length ? "No hay instituciones que coincidan" : "Sin instituciones disponibles"}</h2>
              {available.length > 0 && <button onClick={() => { setQuery(""); setStatus("all"); }}>Limpiar filtros</button>}
            </div>
          )}
          <footer role="status">{results.length} de {available.length} {available.length === 1 ? "institución" : "instituciones"}</footer>
        </div>
      </section>
    </>
  );
}
