import { Notebook } from "@/shared/ui/Notebook";
import { Login } from "@/modules/auth/Login";
import styles from "./page.module.css";

export const metadata = { title: "Notika · Acceso al panel" };

export default function Home() {
  return (
    <main className={styles.screen}>
      <div className={styles.intro}>
        <div className={styles.art}><Notebook /></div>
        <h2>Gestión académica</h2>
        <p>Calificaciones, revisiones y avisos en un solo lugar.</p>
      </div>
      <Login />
    </main>
  );
}
