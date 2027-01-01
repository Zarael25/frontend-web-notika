import type {Announcement} from "./noticeClient";
import styles from "./announcement.module.css";

export function AnnouncementFields({value,onChange,disabled}:{
  value:Announcement;onChange:(value:Announcement)=>void;disabled:boolean;
}){
  return <fieldset className={styles.fields} disabled={disabled}>
    <legend>Nuevo comunicado</legend>
    <label>Título
      <input required maxLength={160} placeholder="Materiales para la próxima clase" value={value.title}
        onChange={e=>onChange({...value,title:e.target.value})}/>
      <small>{value.title.length} / 160</small>
    </label>
    <label>Mensaje
      <textarea required rows={5} maxLength={4000} placeholder="Escribe el mensaje que recibirá cada estudiante."
        value={value.message} onChange={e=>onChange({...value,message:e.target.value})}/>
      <small>{value.message.length} / 4000</small>
    </label>
    <p>Evita incluir datos personales. El comunicado llegará a la bandeja de Notika cuando confirmes el envío.</p>
  </fieldset>;
}
