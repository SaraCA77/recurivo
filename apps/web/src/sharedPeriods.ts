import {occurrence} from "./chargeSchedule.ts";
import {splitContribution,type InsightSub} from "./insightMath.ts";
export type ContributionRow={alias:string;amount:string;paid:boolean};
export type ContributionPeriod={subscriptionId:string;period:string;currency:string;mode:string;rows:ContributionRow[]};
const monthStep:Record<string,number>={MONTHLY:1,QUARTERLY:3,SEMIANNUAL:6,YEARLY:12};
const day=(v:string)=>Date.parse(v.slice(0,10)+"T00:00:00Z");
export function cycleIndex(anchor:string,frequency:string,today:string){
 if(frequency==="WEEKLY")return Math.floor((day(today)-day(anchor))/604800000);
 const a=new Date(day(anchor)),b=new Date(day(today));return Math.floor(((b.getUTCFullYear()-a.getUTCFullYear())*12+b.getUTCMonth()-a.getUTCMonth())/(monthStep[frequency]||1));
}
export function sharedCycle(sub:Pick<InsightSub,"id"|"nextCharge"|"frequency">,today:string,records:ContributionPeriod[]){
 const anchor=sub.nextCharge.slice(0,10);
 const scheduled=occurrence(anchor,sub.frequency,cycleIndex(anchor,sub.frequency,today));
 // Older beta periods were entered by date; preserve the existing record in the same month if unique.
 const own=records.filter(p=>p.subscriptionId===sub.id);
 if(own.some(p=>p.period===scheduled))return scheduled;
 if(sub.frequency==="MONTHLY"){
  const sameMonth=own.filter(p=>p.period.slice(0,7)===scheduled.slice(0,7));
  if(sameMonth.length===1)return sameMonth[0].period;
 }
 return scheduled;
}
export function sharedCycleOptions(sub:Pick<InsightSub,"id"|"nextCharge"|"frequency">,today:string,records:ContributionPeriod[]){
 const anchor=sub.nextCharge.slice(0,10),idx=cycleIndex(anchor,sub.frequency,today),own=records.filter(p=>p.subscriptionId===sub.id);
 const dates=new Set(own.map(p=>p.period));
 for(let i=idx-(sub.frequency==="WEEKLY"?12:6);i<=idx+3;i++){
  const scheduled=occurrence(anchor,sub.frequency,i);
  if(sub.frequency==="MONTHLY"&&own.some(p=>p.period.slice(0,7)===scheduled.slice(0,7)))continue;
  dates.add(scheduled);
 }
 dates.add(sharedCycle(sub,today,records));return [...dates].sort((a,b)=>b.localeCompare(a));
}
export function contributionRows(sub:InsightSub,old:ContributionPeriod|undefined,previous:ContributionPeriod|undefined,es:boolean):ContributionRow[]{
 if(old)return old.rows.map(r=>({...r}));
 return splitContribution(sub).map((amount,i)=>({alias:previous?.rows[i]?.alias||(sub.shareMode==="MEMBER"?(sub.shareWith||(es?"Mi aporte":"My contribution")):(es?"Persona ":"Person ")+(i+1)),amount,paid:false}));
}
