// Civil dates in UTC avoid DST and timezone shifts. Intervals are [start,end).
export const validDate=date=>/^\d{4}-\d{2}-\d{2}$/.test(date||'')&&Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(Date.parse(date+'T00:00:00Z')).toISOString().slice(0,10)===date;
export const daysBetween=(a,b)=>validDate(a)&&validDate(b)?(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000:NaN;
export function cycleDates(meter){
 const length=meter?daysBetween(meter.start,meter.end):NaN;
 if(!Number.isInteger(length)||length<1||length>366)return [];
 return Array.from({length},(_,i)=>new Date(Date.parse(meter.start+'T00:00:00Z')+i*86400000).toISOString().slice(0,10));
}
export function allocateConsumption(total,meter,readings=[],through){
 const end=through&&through<meter?.end?through:meter?.end,dates=cycleDates(meter&&{...meter,end});
 if(!dates.length||!Number.isFinite(total)||total<0)return {days:[],months:[],approximate:false};
 const points=[{date:meter.start,value:0}];
 if(Number.isFinite(meter.baseline))for(const r of [...readings].sort((a,b)=>a.date.localeCompare(b.date))){
  const value=r.value-meter.baseline;
  if(r.date>meter.start&&r.date<=end&&Number.isFinite(value)&&value>=points.at(-1).value&&value<=total&&!points.some(p=>p.date===r.date))points.push({date:r.date,value,measured:true});
 }
 if(points.at(-1).date!==end)points.push({date:end,value:total,measured:false});
 const days=[];let approximate=false;
 for(let i=1;i<points.length;i++){
  const before=points[i-1],after=points[i],segment=cycleDates({start:before.date,end:after.date});
  const crosses=new Set(segment.map(d=>d.slice(0,7))).size>1;
  approximate ||= crosses;
  for(const date of segment)days.push({date,kwh:(after.value-before.value)/segment.length,measured:!!after.measured,approximate:crosses});
 }
 // Preserve total exactly at the aggregation boundary; do not round kWh.
 if(days.length)days.at(-1).kwh=total-days.slice(0,-1).reduce((s,d)=>s+d.kwh,0);
 const months=[];
 for(const day of days){let month=months.find(m=>m.month===day.date.slice(0,7));if(!month){month={month:day.date.slice(0,7),kwh:0,measuredKwh:0,projectedKwh:0,approximate:false};months.push(month);}month.kwh+=day.kwh;month[day.measured?'measuredKwh':'projectedKwh']+=day.kwh;month.approximate ||= day.approximate;}
 if(months.length)months.at(-1).kwh=total-months.slice(0,-1).reduce((s,m)=>s+m.kwh,0);
 return {days,months,approximate};
}
