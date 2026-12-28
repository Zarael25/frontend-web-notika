import Link from "next/link";
import type { WebRole } from "../auth/account";
import { useAcademicFilters } from "../navigation/AcademicSelector";
import { Accounts } from "./Accounts";
import styles from "./students.module.css";

export function Students({ role, register }: { role: WebRole; register: boolean }) {
  const { institution } = useAcademicFilters();
  if (role !== "admin") return <section className={styles.empty}>
    <h1>Estudiantes</h1><p>Consulta los estudiantes de tus clases autorizadas desde Materias.</p>
    <Link href="/materias">Ver materias</Link>
  </section>;
  if (!institution) return <section className={styles.empty}>
    <h1>Estudiantes</h1><p>Sin institución activa.</p>
    <Link href="/instituciones">Gestionar instituciones</Link>
  </section>;
  return <Accounts key={institution.id + String(register)} school={institution.id} name={institution.name} register={register} />;
}
