const refs=data=>[
 ...(data.readings||[]).map(r=>({type:'reading',id:r.id,field:'value',date:r.date,value:r.value})),
 ...(data.bills||[]).flatMap(b=>[{type:'bill',id:b.id,field:'previousReading',date:b.previousReadingDate,value:b.previousReading},{type:'bill',id:b.id,field:'reading',date:b.readingDate,value:b.reading}]),
 ...(data.meter?[{type:'meter',id:'meter',field:'baseline',date:data.meter.start,value:data.meter.baseline}]:[])
];
export function detectReadingReviews(data){
 const groups=new Map();
 for(const ref of refs(data)){
  // Old decimal-point entries such as 8.539 may have meant 8539. They may also
  // be genuine fractions. Never scale without the user's explicit decision.
  if(!ref.date||!Number.isFinite(ref.value)||ref.value<=0||ref.value>=1000||!/^\d+\.\d{3}$/.test(String(ref.value)))continue;
  const key=`${ref.date}|${ref.value}`;
  if(!groups.has(key))groups.set(key,{key,date:ref.date,value:ref.value,status:'pending',references:[]});
  groups.get(key).references.push(ref);
 }
 return [...groups.values()];
}
export function pendingReadingReviews(data){
 const live=refs(data);
 return (data.readingReviews||[]).filter(r=>r.status==='pending'&&r.references.some(ref=>live.some(l=>l.type===ref.type&&l.id===ref.id&&l.field===ref.field&&l.date===ref.date&&l.value===ref.value)));
}
export function resolveReadingReviews(data,choices){
 const updated=structuredClone(data);
 for(const review of pendingReadingReviews(updated)){
  const decision=choices[review.key];
  if(!['keep','thousands'].includes(decision))throw new Error('Confira cada leitura e escolha como ela deve ser interpretada.');
  const value=decision==='thousands'?review.value*1000:review.value;
  for(const ref of review.references){
   const record=ref.type==='meter'?updated.meter:updated[ref.type==='bill'?'bills':'readings'].find(r=>r.id===ref.id);
   if(record&&record[ref.field]===ref.value)record[ref.field]=value;
  }
  review.status='confirmed';review.decision=decision;review.correctedValue=value;
 }
 const ordered=refs(updated).filter(r=>r.date&&Number.isFinite(r.value)).sort((a,b)=>a.date.localeCompare(b.date));
 if(ordered.some((r,i)=>i&&(r.value<ordered[i-1].value||r.date===ordered[i-1].date&&r.value!==ordered[i-1].value)))throw new Error('As escolhas deixam as leituras fora de ordem. Confira todos os registros relacionados. Nenhum dado foi alterado.');
 return updated;
}
