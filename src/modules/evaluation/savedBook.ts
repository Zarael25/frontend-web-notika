export type Activity={id:string;code:string;title:string;category:"practice"|"exam";max:number;linked:boolean;origin:"classroom"|"manual"};
export type Cell={rejected?:boolean;revision?:number;draftRevision?:number;publishedRevision?:number;publishedAt?:string;draftResult?:string;history?:{date:string;role:string;previous?:number;score?:number;result:string;reason:string}[];localExcluded?:boolean;status:"review"|"missing"|"unassigned"|"pendingDelivery"|"pendingGrade"|"graded";
  original?:number;draft?:number;published?:number;observed?:number;basis?:string;source?:string;
  draftStatus?:string;reason?:string;result?:string;readAt?:string};
type Average={average:number|null;counted:number;pendingDelivery:number;pendingGrade:number;review:number;unassigned:number;provisional:boolean};
type Controls={practice:Average;exam:Average;subtotal:{points:number;provisional:boolean}|null};
export type Student={controls?:Record<Version,Controls>;seatId?:string;studentCode:string;displayName:string;parallel:string;listNumber:number;linked:boolean;cells:Cell[]};
export type SavedBook={averageVisible?:{practice:boolean;exam:boolean};canEdit?:boolean;revision:number;limits:{practice:number;exam:number};archived:Activity[];institutionId:string;classId:string;academicYear:number;subjectId:string;ordinal:number;
  classroomLinked:boolean;activities:Activity[];students:Student[]};

export async function savedBook(id:string,year:string,classId:string,subject:string,ordinal:number,signal:AbortSignal,comparison=false):Promise<SavedBook>{
  const query=new URLSearchParams({id,year,classId,resource:comparison?"comparison":"gradebook",ordinal:String(ordinal)});
  const res=await fetch("/api/institutions?"+query,{cache:"no-store",signal});
  if(!res.ok) throw new Error("Unavailable gradebook");
  const data:SavedBook=await res.json();
  if(data.classId!==classId || data.institutionId!==id || data.academicYear!==Number(year) ||
    data.subjectId!==subject || data.ordinal!==ordinal || !Array.isArray(data.activities) || !Array.isArray(data.students) ||
    data.students.some(s=>!Array.isArray(s.cells) || s.cells.length!==data.activities.length))
    throw new Error("Invalid gradebook");
  return data;
}

export const versions={summary:"Resumen",original:"Original",draft:"Borrador",published:"Publicada"};
export type Version=keyof typeof versions;
export const filters={all:"Todos los estados",pending:"Pendientes y revisión",review:"Conflictos y revisión",
  pendingDelivery:"Sin entregar",pendingGrade:"Por calificar",missing:"Sin registro",unassigned:"Sin asignar",
  excluded:"Excluidos en Notika",original:"Con original",draft:"Con borrador",published:"Con publicación"};
export type Filter=keyof typeof filters;
export function matchesCell(cell:Cell,filter:Filter){
  if(filter==="all") return true;
  if(cell.localExcluded) return filter==="excluded";
  if(filter==="pending") return ["pendingDelivery","pendingGrade","review"].includes(cell.status);
  if(filter==="original" || filter==="draft" || filter==="published") return cell.status!=="unassigned" && cell[filter]!=null;
  return cell.status===filter;
}

export function tableRows(book:SavedBook,search:string,parallel:string,category:string,filter:Filter){
  const normalize=(v:string)=>v.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
  const query=normalize(search);
  const indices=book.activities.flatMap((a,i)=>!category || a.category===category?[i]:[]);
  const rows=book.students.filter(row=>(!parallel || row.parallel===parallel) &&
    normalize(row.displayName+" "+row.studentCode).includes(query))
    .map(row=>({...row,cells:indices.map(i=>row.cells[i])}));
  return {columns:indices.map(i=>book.activities[i]),rows:rows.filter(row=>filter==="all" || row.cells.some(c=>matchesCell(c,filter)))};
}

export function displayCell(cell:Cell,version:Version="summary"){
  if(cell.localExcluded) return {score:"—",label:"Excluido en Notika",color:"excluded"};
  if(cell.status==="unassigned") return {score:"—",label:"Sin asignar",color:"excluded"};
  if(cell.draftResult==="pendingGrade" && (version==="summary" || version==="draft"))
    return {score:"—",label:"Por calificar",color:"change"};
  if(cell.rejected && version==="summary" && cell.published==null)return {score:"—",label:"Rechazada",color:"excluded"};
  const source=version==="summary"?(cell.draft!=null?"draft":cell.published!=null?"published":"original"):version;
  const score=cell[source];
  const label=cell.status==="graded" && source==="draft" && cell.draftResult==="copied"?"Copia":
    cell.status==="graded" && source==="draft" && cell.draftResult==="notSubmitted"?"No entregó":cell.status==="review"?"Revisar":cell.status==="missing"?"Sin registro":
    cell.status==="pendingDelivery"?"Sin entregar":
    cell.status==="pendingGrade"?"Por calificar":score==null?"Sin "+versions[source].toLowerCase():versions[source];
  const color=cell.status==="review"?"conflict":cell.status==="missing" || (cell.status==="graded" && score==null)?"excluded":
    cell.status!=="graded"?"change":source==="draft"?"same":source==="published"?"create":"original";
  return {score:score??"—",label,color,source:score!=null && label!==versions[source]?versions[source]:undefined};
}

export type ActivityOperation="edit"|"remove"|"restore";
export async function changeActivity(book:SavedBook,activity:Activity,operation:ActivityOperation,category:Activity["category"],number:number){
  const query=new URLSearchParams({id:book.institutionId,year:String(book.academicYear),classId:book.classId,
    ordinal:String(book.ordinal),resource:"activity"});
  const res=await fetch("/api/institutions?"+query,{method:"POST",cache:"no-store",
    headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
    body:JSON.stringify({assessmentId:activity.id,operation,revision:book.revision,category,number,confirmed:true})});
  const data=await res.json().catch(()=>null);
  if(!res.ok || !data){
    if(data?.code==="aboveMaximum") throw new Error("Hay notas que superan el máximo de la categoría elegida. Se conservó la actividad anterior.");
    if(data?.code==="duplicateCode") throw new Error("El número ya está en uso en esta categoría.");
    if(data?.code==="differentCourse") throw new Error("Revisa el vínculo de la clase con el curso original de Classroom.");
    throw new Error("No se pudo confirmar la operación. Actualiza el registro antes de volver a intentarlo.");
  }
  return data.operation as "edit"|"archive"|"delete"|"restore";
}

export async function updateExclusions(book:SavedBook,assessmentId:string,exclude:string[],restore:string[]){
  const params=new URLSearchParams({id:book.institutionId,year:String(book.academicYear),classId:book.classId,
    ordinal:String(book.ordinal),resource:"exclusions"});
  const res=await fetch("/api/institutions?"+params,{method:"POST",cache:"no-store",
    headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
    body:JSON.stringify({assessmentId,revision:book.revision,confirmed:true,exclude,restore})});
  if(!res.ok) throw new Error("Exclusions not confirmed");
}

export const commands={missing:"No entregó",copy:"Copia confirmada",pending:"Por calificar",restore:"Restaurar original"};
export function draftLabel(value:string,cell:Cell,max:number,admin:boolean){
  if(value==="restore") return cell.original==null?null:"Original · "+cell.original;
  if(value==="copy") return admin && max>=2 && cell.status!=="pendingDelivery"?"Copia · 2":null;
  if(value==="missing") return "No entregó · 1";
  if(value==="pending") return "Por calificar";
  if(!/^[0-9]{1,6}(?:[.,][0-9]{1,10})?$/.test(value)) return null;
  const n=Number(value.replace(",","."));
  return n===0?"No entregó · 1":n>=1 && n<=max?String(n):null;
}
export function editableCell(cell:Cell,admin:boolean){
  return !cell.localExcluded && ["graded","pendingGrade","pendingDelivery"].includes(cell.status) &&
    (!cell.draftStatus || ["pending","failed"].includes(cell.draftStatus)) && (admin || cell.draftResult!=="copied");
}
export async function saveCorrections(book:SavedBook,reason:string,changes:{seatId:string;assessmentId:string;value:string}[],copyConfirmed:boolean){
  const params=new URLSearchParams({id:book.institutionId,year:String(book.academicYear),classId:book.classId,
    ordinal:String(book.ordinal),resource:"drafts"});
  const res=await fetch("/api/institutions?"+params,{method:"POST",cache:"no-store",
    headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
    body:JSON.stringify({revision:book.revision,confirmed:true,changes,reason,copyConfirmed})});
  if(!res.ok) throw new Error(res.status===409?"El registro cambió. Revisa las notas actualizadas antes de repetir los cambios.":
    res.status===403?"Ya no tienes permiso para corregir esta clase.":"No se pudo confirmar el guardado. Verifica el registro antes de reintentar.");
}

export function nextDraftCell(rows:Student[],admin:boolean,r:number,c:number,key:string,shift:boolean){
  const directions:Record<string,[number,number]>={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1],Enter:[shift?-1:1,0]};
  if(!Object.hasOwn(directions,key))return undefined;
  const [dy,dx]=directions[key];
  for(r+=dy,c+=dx;r>=0 && r<rows.length && c>=0 && c<rows[r].cells.length;r+=dy,c+=dx){
    if(editableCell(rows[r].cells[c],admin))return r+":"+c;
  }
  return null;
}

export function averageDetails(value:Average){
  return [value.counted+" en el cálculo",value.pendingDelivery && value.pendingDelivery+" sin entregar",
    value.pendingGrade && value.pendingGrade+" por calificar",value.review && value.review+" sin valor disponible o en revisión",
    value.unassigned && value.unassigned+" sin asignar o excluidas"].filter(Boolean).join(" · ");
}

export function gradeColumns(activities:Activity[]){
  return activities.flatMap((a,i):(number|Activity["category"])[] =>
    activities[i+1]?.category===a.category?[i]:[i,a.category]);
}

export type AuditEntry={role:"owner"|"assistant"|"student";at:string;action:string;status:"success"|"denied"|"failed";count?:number;before?:number;after?:number};
export async function readGradeAudit(id:string,year:string,classId:string,ordinal:number,signal:AbortSignal):Promise<AuditEntry[]>{
  const query=new URLSearchParams({id,year,classId,resource:"audit",ordinal:String(ordinal)});
  const res=await fetch("/api/institutions?"+query,{cache:"no-store",signal});
  if(!res.ok)throw new Error("Audit unavailable");
  const data=await res.json();
  if(data.institutionId!==id || data.academicYear!==Number(year) || data.classId!==classId || data.ordinal!==ordinal ||
    !Array.isArray(data.entries) || data.entries.length>100)throw new Error("Invalid audit scope");
  return data.entries;
}
