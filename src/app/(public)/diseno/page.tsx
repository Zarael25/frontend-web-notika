import { Panel, Badge } from "@/shared/ui/Controls";
import { Notebook } from "@/shared/ui/Notebook";
import { Palette, FormExample } from "./Examples";
import styles from "./page.module.css";

export default function DesignGallery() {
  return (
    <main className="wrap">
      <section className={styles.hero}>
        <div>
          <p className={styles.kicker}>Administrador web</p>
          <h1>Sistema de diseño</h1>
          <p>Identidad visual y componentes de Notika</p>
        </div>
        <Notebook />
      </section>
      <div className={styles.grid}>
        <div className={styles.full}>
          <Panel title="Paleta de color"><Palette /></Panel>
        </div>
        <Panel title="Tipografía">
          <div className={styles.type}>
            <span>Aa</span>
            <div><strong>Outfit</strong><p>Títulos y cifras destacadas</p></div>
          </div>
          <div className={styles.type}>
            <span>Aa</span>
            <div><strong>Plus Jakarta Sans</strong><p>Textos, campos y botones</p></div>
          </div>
        </Panel>
        <Panel title="Controles y estados">
          <FormExample />
          <div className={styles.badges}>
            <Badge tone="success">Publicada</Badge>
            <Badge tone="info">Nueva</Badge>
            <Badge tone="draft">Borrador</Badge>
            <Badge tone="pending">Pendiente</Badge>
          </div>
        </Panel>
      </div>
    </main>
  );
}
