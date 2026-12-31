import type {SavedBook,Cell} from "./savedBook";
export const actions={create:"Altas",change:"Cambios",same:"Sin cambios",conflict:"Conflictos",excluded:"Sin asignar"};
export const states={graded:"Con nota",pendingDelivery:"Pendiente de entrega",pendingGrade:"Pendiente de calificación",review:"Revisar",unassigned:"Sin asignar"};
export type Row={localExcluded?:boolean;basis?:"zero"|"pendingDelivery";history?:{readAt:string;title?:string;delivery?:keyof typeof states|"localExcluded";score?:number;reason?:string}[];
  studentCode:string;displayName:string;parallel:string;listNumber:number;previous?:number;score?:number;observed?:number;
  status:keyof typeof states;action:keyof typeof actions;reason?:string};
export type Work={sourceMax?:number;id:string;title:string;code:string;max:number;reviewedRecipients?:boolean};
export type Result={snapshot:string;rows:Row[];unmatched:number};

export async function readPreview(endpoint:URL,works:Work[],ordinal:number,version:string,signal:AbortSignal,
  update:(id:string,result:Result|null)=>void) {
  const queue=[...works];
  let roster:string|undefined;
  async function read(){
    while(queue.length && !signal.aborted){
      const work=queue.shift()!;
      try {
        const res=await fetch(endpoint,{method:"POST",cache:"no-store",signal:signal,
          headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
          body:JSON.stringify({workId:work.id,ordinal,version})});
        if(!res.ok) throw new Error();
        const result=await res.json();
        if(typeof result.snapshot!=="string" || !/^[a-f0-9]{64}$/.test(result.snapshot) || result.title!==work.title || result.max!==work.max || !Array.isArray(result.rows) ||
          !Number.isSafeInteger(result.unmatched) || result.unmatched<0 ||
          !result.rows.every((r:Row)=>r && Object.hasOwn(actions,r.action) && Object.hasOwn(states,r.status) && r.studentCode)) throw new Error();
        if(new Set(result.rows.map((r:Row)=>r.studentCode)).size!==result.rows.length) throw new Error();
        const signature=JSON.stringify(result.rows.map((r:Row)=>[r.studentCode,r.parallel,r.listNumber]));
        roster??=signature;
        if(roster!==signature) throw new Error();
        if(!signal.aborted) update(work.id,result);
      } catch {
        if(!signal.aborted) update(work.id,null);
      }
    }
  }
  await Promise.all([read(),read()]);
}

export function previewGrid(works:Work[], results:Record<string,Result|null>, activity:string, filter:string, search:string) {
  const columns=works.filter(w=>!activity || activity===w.id).map(work=>{
    const match=/^(TP|EX)(\d+)$/i.exec(work.code);
    const exam=match?.[1].toUpperCase()==="EX";
    const number=Number(match?.[2]??0);
    return {...work,exam,number,short:match?(exam?"E":"P")+number:work.code};
  }).sort((a,b)=>Number(a.exam)-Number(b.exam)||a.number-b.number);
  const students=new Map<string,{person:Row;cells:Map<string,Row>}>();
  const normalize=(s:string)=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
  const query=normalize(search);
  const totals={create:0,change:0,same:0,conflict:0,excluded:0};
  for(const work of columns){
    const result=results[work.id];
    if(!result) continue;
    if(!query) totals.conflict+=result.unmatched;
    for(const row of result.rows){
      if(query && !normalize(row.displayName+" "+row.studentCode).includes(query)) continue;
      totals[row.action]++;
      if(!students.has(row.studentCode)) students.set(row.studentCode,{person:row,cells:new Map()});
      if(!filter || row.action===filter || (!row.localExcluded && row.status===filter)) students.get(row.studentCode)!.cells.set(work.id,row);
    }
  }
  return {columns,totals,visible:[...students.values()].filter(s=>s.cells.size)};
}

export const comparisons={conflict:"Conflicto",changed:"Cambio en Classroom",manual:"Ajuste manual",different:"Difiere de la publicada",
  pending:"Pendiente",missing:"Sin registro",same:"Sin diferencias",excluded:"Sin asignar o excluido"};
export type ComparisonState=keyof typeof comparisons;
export function compareCell(cell:Cell,live?:Row):ComparisonState{
  if(cell.localExcluded)return "excluded";
  if(cell.status==="review" || live?.action==="conflict" || cell.draftStatus==="failed")return "conflict";
  if(live?.action==="change" || live?.action==="create")return "changed";
  if(cell.status==="unassigned")return "excluded";
  if(cell.status==="missing")return "missing";
  if(cell.source==="manual")return "manual";
  if(cell.published!=null && ((cell.draft??cell.original)!=null && (cell.draft??cell.original)!==cell.published ||
    cell.original!=null && cell.original!==cell.published))return "different";
  if(cell.status==="pendingGrade" || cell.status==="pendingDelivery")return "pending";
  if(cell.draft!=null && cell.original!==cell.draft)return "conflict";
  return "same";
}
export type ComparisonRead={rows:Map<string,Row>;unmatched:number};
export async function readComparison(book:SavedBook,signal:AbortSignal,progress:(done:number)=>void){
  const endpoint=new URL("/api/institutions",window.location.origin);
  endpoint.search=new URLSearchParams({id:book.institutionId,classId:book.classId,year:String(book.academicYear),resource:"classroom-work"}).toString();
  const res=await fetch(endpoint,{cache:"no-store",signal});
  if(!res.ok)throw new Error();
  const view:{version:string;rows:(Work & {ordinal:number;issue:string})[]}=await res.json();
  const targets=book.activities.filter(a=>a.linked);
  const selected=targets.map(a=>{
    const found=view.rows.filter(w=>w.ordinal===book.ordinal && w.code===a.code);
    if(found.length!==1 || found[0].issue || found[0].max!==a.max)throw new Error();
    return found[0];
  });
  const results=new Map<string,ComparisonRead>();
  endpoint.searchParams.set("resource","classroom-submissions");
  await readPreview(endpoint,selected,book.ordinal,view.version,signal,(id,result)=>{
    if(!result || result.rows.length!==book.students.length)return;
    const rows=new Map(result.rows.map(r=>[r.studentCode,r]));
    if(book.students.some(s=>!rows.has(s.studentCode)))return;
    results.set(targets[selected.findIndex(w=>w.id===id)].id,{rows,unmatched:result.unmatched});
    progress(results.size);
  });
  if(signal.aborted || !targets.length || results.size!==targets.length)throw new Error();
  return results;
}

export const sheetStates={create:"Falta enviar",change:"Cambio pendiente",conflict:"Revisar Sheets",same:"Coincide",excluded:"No aplica"};
export type SheetState=keyof typeof sheetStates;
type SheetCell={status:SheetState;address:string;current:number|string|null;detail:string;published:number|null;revision?:number};
type SheetView={classId:string;ordinal:number;fileId:string;activities:{code:string;category:string}[];
  students:{studentCode:string;tab:string;cells:SheetCell[]}[]};
export type SheetRead=Map<string,Map<string,SheetCell & {tab:string}>>;
export function matchSheets(book:SavedBook,view:SheetView){
  if(view.classId!==book.classId || view.ordinal!==book.ordinal || !view.fileId ||
    view.activities.length!==book.activities.length || view.students.length!==book.students.length)throw new Error();
  const people=new Map(view.students.map(p=>[p.studentCode,p]));
  const columns=new Map(view.activities.map((a,i)=>[a.code,i]));
  if(people.size!==view.students.length || columns.size!==view.activities.length)throw new Error();
  const result:SheetRead=new Map();
  for(const student of book.students){
    const person=people.get(student.studentCode);
    if(!person || person.cells.length!==columns.size || result.has(student.studentCode))throw new Error();
    const row:Map<string,SheetCell & {tab:string}>=new Map();
    for(const [i,a] of book.activities.entries()){
      const j=columns.get(a.code.replace(/^TP0*/,"P").replace(/^EX0*/,"E"));
      if(j===undefined || view.activities[j].category!==a.category)throw new Error();
      const c=person.cells[j],local=student.cells[i];
      if(!Object.hasOwn(sheetStates,c.status) || c.revision!==local.draftRevision ||
        c.published!==(local.published??null) || (c.status==="same" && c.current!==(local.draft??local.published)))throw new Error();
      row.set(a.id,{status:c.status,address:c.address,current:c.current,detail:c.detail,tab:person.tab,
        revision:c.revision,published:c.published});
    }
    result.set(student.studentCode,row);
  }
  return result;
}
export async function readSheets(book:SavedBook,signal:AbortSignal){
  const query=new URLSearchParams({id:book.institutionId,classId:book.classId,year:String(book.academicYear),
    ordinal:String(book.ordinal),resource:"sync-preview"});
  const res=await fetch("/api/institutions?"+query,{cache:"no-store",signal});
  if(!res.ok)throw new Error();
  return matchSheets(book,await res.json());
}
export function sheetDifference(status?:SheetState){
  return status==="create" || status==="change" || status==="conflict";
}
