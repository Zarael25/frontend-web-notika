export type Scope={id:string;year:string;courseId:string;subjectId:string;ordinal:number};
export type Person={userId:string;displayName:string;studentCode:string;activityIds:string[];courseId:string};
export type Announcement={title:string;message:string};
export function validAnnouncement({title,message}:Announcement){
  return Boolean(title.trim() && message.trim() && title.length<=160 && message.length<=4000);
}
type List={classId:string;ordinal:number;kind:"grades"|"announcement";subject:string;recipientCount:number;recipients:Person[];
  activities:{id:string;code:string;title:string}[]};
export type Roster=List & {institutionId:string;academicYear:number;currentOrdinal:number;pushUserId?:string};
export function canSendNotice({ordinal,currentOrdinal}:Pick<Roster,"ordinal"|"currentOrdinal">){
  return [1,2,3].includes(currentOrdinal) && ordinal>=1 && ordinal<=currentOrdinal;
}
export function directoryError(status:number){
  switch(status){
    case 401:return "La sesión venció. Vuelve a iniciar sesión.";
    case 403:return "Solo el administrador puede consultar los destinatarios.";
    case 404:return "La clase o el trimestre no están disponibles. Revisa la gestión activa y el trimestre vigente.";
    case 409:return "Hay un conflicto en las inscripciones o en el calendario. Revisa la clase y la gestión.";
    default:return "No se pudo consultar la lista. Comprueba la conexión con Notika.";
  }
}
type Preview=List & {requestId?:string;stamp?:string;channels:string[];title:string;message:string;
  exclusions:{userId:string;reason:string}[];pendingCount:number};
export function noticeUrl(scope:Scope,classId:string,resource:string){
  const {id,year,ordinal,courseId}=scope;
  const query=new URLSearchParams({id,year,ordinal:String(ordinal),classId,resource});
  if(["notice-recipients","announcement-recipients","notice-history","announcement-history"].includes(resource))query.set("courseId",courseId);
  return "/api/institutions?"+query;
}

function normalize(value:string){
  return value.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
}
export function filterPeople(people:Person[],activity:string,search:string){
  const term=normalize(search);
  return people.filter(p=>(!activity || p.activityIds.includes(activity)) &&
    normalize(p.displayName+" "+p.studentCode).includes(term));
}

export class StaleNotice extends Error {}
async function post(url:string,input:object){
  const res=await fetch(url,{method:"POST",cache:"no-store",
    headers:{"Content-Type":"application/json","X-Notika-Client":"web"},body:JSON.stringify(input)});
  if(res.status===409)throw new StaleNotice();
  if(!res.ok)throw new Error();
  return res.json();
}

export async function prepareNotice(scope:Scope,classId:string,activityId:string,selected:string[],draft?:Announcement,includePush=false){
  const userIds=[...new Set(selected)];
  if(!userIds.length || userIds.length>1000)throw new Error();
  if(draft && (activityId || !validAnnouncement(draft)))throw new Error();
  const content=draft?{title:draft.title.trim(),message:draft.message.trim()}:undefined;
  const input={courseId:scope.courseId,includePush,userIds,...(content?
    {kind:"announcement",...content}:{kind:"grades",...(activityId?{activityId}:{})})};
  const preview:Preview=await post(noticeUrl(scope,classId,"notice-preview"),input);
  const ids=[...preview.recipients,...preview.exclusions].map(p=>p.userId);
  if(preview.classId!==classId || preview.ordinal!==scope.ordinal || preview.kind!==input.kind ||
    (content && (preview.title!==content.title || preview.message!==content.message || preview.pendingCount!==0 ||
      preview.activities.length || preview.recipients.some(p=>p.activityIds.length))) ||
    preview.channels.join(",")!==(includePush?"inbox,push":"inbox") || preview.recipientCount!==preview.recipients.length ||
    ids.length!==userIds.length || new Set(ids).size!==ids.length || ids.some(id=>!userIds.includes(id)) ||
    preview.recipients.some(p=>p.courseId!==scope.courseId || (activityId && !p.activityIds.includes(activityId))) ||
    (preview.recipientCount && (!preview.requestId || !preview.stamp)))throw new Error();
  const {requestId,stamp}=preview;
  async function confirm(){
    if(!requestId || !stamp || !preview.recipientCount)throw new StaleNotice();
    const result=await post(noticeUrl(scope,classId,"notice-confirm"),{...input,requestId,stamp,confirmed:true});
    if(result.requestId!==requestId || result.recipientCount!==preview.recipientCount || result.pushRequested!==includePush)
      throw new Error();
    return result.recipientCount as number;
  }
  return {preview,confirm};
}

export type Delivery={
  id:string;displayName:string;studentCode:string;inbox:"pending"|"failed"|"delivered"|"read";
  deliveredAt?:string;readAt?:string;retriedAt?:string;pushAttemptedAt?:string;
  push:"off"|"unknown"|"pending"|"processing"|"skipped"|"simulated"|"accepted"|"uncertain"|"failed"|"unregistered";
  retryInbox:boolean;retryPush:boolean;
};
export type NoticeBatch={batchId:string;title:string;message:string;authorizedAt:string;recipients:Delivery[];stamp?:string};
export type HistoryScope={scope:Scope;classId:string;kind:List["kind"]};

export async function loadHistory({scope,classId,kind}:HistoryScope,signal:AbortSignal){
  const res=await fetch(noticeUrl(scope,classId,kind==="grades"?"notice-history":"announcement-history"),
    {cache:"no-store",signal});
  if(!res.ok)throw new Error();
  const result=await res.json();
  if(result.classId!==classId || result.kind!==kind || result.ordinal!==scope.ordinal ||
    result.courseId!==scope.courseId || !Array.isArray(result.history))throw new Error();
  return result.history as NoticeBatch[];
}

export async function retryHistory({scope,classId,kind}:HistoryScope,batch:NoticeBatch){
  const {batchId,stamp}=batch;
  if(!stamp || !batch.recipients.some(r=>r.retryInbox || r.retryPush))throw new StaleNotice();
  const result=await post(noticeUrl(scope,classId,"notice-retry"),{batchId,stamp,confirmed:true,kind,courseId:scope.courseId});
  if(result.batchId!==batchId || !Number.isInteger(result.inboxCount) || !Number.isInteger(result.pushCount))throw new Error();
  return {inboxCount:result.inboxCount as number,pushCount:result.pushCount as number};
}
