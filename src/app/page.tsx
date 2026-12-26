import Image from "next/image";
import styles from "./page.module.css";

export default function Home() {
  return (
    <main className={styles.screen}>
      <Image src="/notika.svg" alt="Notika" width={192} height={168} unoptimized />
      <h1>Panel de administración</h1>
      <p>Prototipo en desarrollo</p>
    </main>
  );
}
