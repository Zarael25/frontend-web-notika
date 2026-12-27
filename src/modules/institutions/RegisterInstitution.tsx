import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import Image from "next/image";
import { saveSchool, type School as Institution } from "./api";
import styles from "./register.module.css";

const departments = ["Beni", "Chuquisaca", "Cochabamba", "La Paz", "Oruro", "Pando", "Potosí", "Santa Cruz", "Tarija"];

async function thumbnail(file: File) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error("Elige un PNG, JPG o WebP de hasta 5 MB.");
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    const context = canvas.getContext("2d");
    if (!context) throw new Error();
    const scale = 160 / Math.max(bitmap.width, bitmap.height);
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    context.drawImage(bitmap, (160 - width) / 2, (160 - height) / 2, width, height);
    const png = canvas.toDataURL("image/png");
    if (png.length <= 90000) return png;
    const smaller = document.createElement("canvas");
    smaller.width = smaller.height = 120;
    const scaled = smaller.getContext("2d");
    if (!scaled) throw new Error();
    scaled.drawImage(canvas, 0, 0, 120, 120);
    return smaller.toDataURL("image/png");
  } finally {
    bitmap.close();
  }
}

type Props = { initial: Institution | null; close: () => void; saved: (name: string) => void };

export function RegisterInstitution({ initial, close, saved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState(initial?.logo ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { dialog.current?.showModal(); }, []);

  async function preview(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      setLogo(await thumbnail(file));
    } catch {
      setError("No se pudo leer el logotipo. Elige un PNG, JPG o WebP válido de hasta 5 MB.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) ?? "").trim();
    const name = field("name");
    if (!name) {
      setError("Escribe el nombre de la unidad educativa.");
      event.currentTarget.querySelector<HTMLInputElement>("input[name=name]")?.focus();
      return;
    }
    try {
      setBusy(true);
      await saveSchool({
        name, sie: field("sie"), town: field("town"), department: field("department"),
        address: field("address"), logo, active: field("status") === "active",
      }, initial);
      dialog.current?.close();
      saved(name);
    } catch (cause) {
      setBusy(false);
      setError(cause instanceof Error ? cause.message : "No se pudo guardar la institución.");
    }
  }

  return (
    <dialog className={styles.dialog} ref={dialog} onCancel={e => { if (busy) e.preventDefault(); }} onClose={close} aria-labelledby="new-school">
      <form onSubmit={submit}>
        <div className={styles.heading}>
          <h2 id="new-school">{initial ? "Editar institución" : "Nueva institución"}</h2>
          <button type="button" disabled={busy} aria-label="Cerrar" onClick={() => dialog.current?.close()}><X size={21} /></button>
        </div>
        <p>{initial ? "Los cambios se aplicarán a esta institución." : "Podrás configurar la gestión académica después de guardar."}</p>
        <div className={styles.logo}>
          <div>{logo ? <Image unoptimized src={logo} alt="Vista previa del logotipo" width={54} height={54} /> : <ImagePlus size={25} />}</div>
          <div>
            <input hidden ref={upload} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Logotipo"
              onChange={e => { preview(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" disabled={busy} onClick={() => upload.current?.click()}>
              {busy ? "Procesando…" : logo ? "Cambiar logotipo" : "Subir logotipo"}
            </button>
            {logo && <button type="button" disabled={busy} onClick={() => { setLogo(""); setError(""); }}>Quitar</button>}
            <p>PNG, JPG o WebP de hasta 5 MB</p>
          </div>
        </div>
        <div className={styles.fields} onChange={() => setError("")}>
          <label>Nombre de la unidad educativa *
            <input name="name" defaultValue={initial?.name} required maxLength={120} placeholder="Ej. San Gabriel" />
          </label>
          <label>Código SIE<input name="sie" defaultValue={initial?.sie} maxLength={32} /></label>
          <label>Estado<select name="status" defaultValue={initial?.active === false ? "inactive" : "active"}><option value="active">Activa</option><option value="inactive">Inactiva</option></select></label>
          <label>Departamento<select name="department" defaultValue={initial?.department}><option value="">Seleccionar</option>
            {departments.map(name => <option key={name}>{name}</option>)}
          </select></label>
          <label>Municipio<input name="town" defaultValue={initial?.town} maxLength={90} /></label>
          <label>Dirección<input name="address" defaultValue={initial?.address} maxLength={180} /></label>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</button>
          <button disabled={busy} type="submit">{initial ? "Guardar cambios" : "Guardar institución"}</button>
        </footer>
      </form>
    </dialog>
  );
}
