export type Limits = {practice:number; exam:number};
export type Annual = Limits & {institutionId:string; academicYear:number; revision:number; mixed:boolean; configured:boolean; classes:number};

export async function annualLimits(id:string, year:string, input?:Limits & {revision:number}) {
  const params=new URLSearchParams({id,year,resource:"annual-limits"});
  const response=await fetch("/api/institutions?"+params,{
    method:input?"POST":"GET",cache:"no-store",
    headers:{"Content-Type":"application/json","X-Notika-Client":"web"},
    body:input && JSON.stringify({practice:input.practice,exam:input.exam,revision:input.revision,confirmed:true}),
  });
  if (response.status===409) throw new Error("La configuración cambió. Recarga la página antes de guardar.");
  if (!response.ok) throw new Error("No se pudieron verificar los máximos de la gestión.");
  const result:Annual=await response.json();
  if (result.institutionId!==id || String(result.academicYear)!==year ||
    ![result.practice,result.exam].every(n=>Number.isSafeInteger(n) && n>0) ||
    !Number.isSafeInteger(result.revision) || typeof result.mixed!=="boolean" ||
    (input && (result.revision!==input.revision+1 || result.practice!==input.practice || result.exam!==input.exam)))
    throw new Error("La respuesta no corresponde a esta gestión.");
  return result;
}
