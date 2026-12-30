import {outgoing,type Sharing} from "./sharing.ts";
export type StoredCharge={id:string;amount:string;expectedAmount:string;currency:string;chargedAt:string;status:string;note?:string|null};
export type BillingSubscription=Sharing&{id:string;name:string;frequency:string;nextCharge:string;status:string;autoRenew:boolean;charges:StoredCharge[];plan?:string|null};
export type ChargeRow=StoredCharge&{subscriptionId:string;name:string;scheduledAt?:string;projected:boolean};
const iso=(d:Date)=>d.toISOString().slice(0,10);
const date=(s:string)=>new Date(s.slice(0,10)+"T00:00:00Z");
const months:Record<string,number>={MONTHLY:1,QUARTERLY:3,SEMIANNUAL:6,YEARLY:12};
export function occurrence(anchor:string,frequency:string,index:number):string{
 const d=date(anchor);if(frequency==="WEEKLY"){d.setUTCDate(d.getUTCDate()+index*7);return iso(d)}
 const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+(months[frequency]||1)*index);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return iso(d)
}
export const scheduledId=(id:string,day:string)=>"scheduled:"+id+":"+day;
export function buildChargeRows(subs:BillingSubscription[],today:string):ChargeRow[]{
 const start=date(today);start.setUTCFullYear(start.getUTCFullYear()-1);
 const end=date(today);end.setUTCDate(end.getUTCDate()+90);
 const rows:ChargeRow[]=[];
 for(const s of subs){
  const prefix="scheduled:"+s.id+":";
  for(const c of s.charges)rows.push({...c,subscriptionId:s.id,name:s.name,projected:false,scheduledAt:c.id.startsWith(prefix)?c.id.slice(prefix.length):undefined});
  if(!["ACTIVE","TRIAL"].includes(s.status)||s.status==="TRIAL"&&!s.autoRenew)continue;
  const anchor=s.nextCharge.slice(0,10);if(!Number.isFinite(date(anchor).valueOf()))continue;
  const step=s.frequency==="WEEKLY"?7:28*(months[s.frequency]||1);
  const skip=Math.max(0,Math.floor((start.valueOf()-date(anchor).valueOf())/86400000/step)-3);
  // Jump near the visible range using calendar months, not an assumed 28-day month.
  const first=s.frequency==="WEEKLY"?skip:Math.max(0,Math.floor(((start.getUTCFullYear()-date(anchor).getUTCFullYear())*12+start.getUTCMonth()-date(anchor).getUTCMonth())/(months[s.frequency]||1))-1);
  if(!s.autoRenew&&first>0)continue;
  for(let i=first;i<first+70;i++){
   const day=occurrence(anchor,s.frequency,i);if(day>iso(end))break;
   if(day>=iso(start)&&!s.charges.some(c=>c.id===scheduledId(s.id,day)||(!c.id.startsWith(prefix)&&c.chargedAt.slice(0,10)===day&&c.currency===s.currency))){
    const amount=String(outgoing(s));rows.push({id:scheduledId(s.id,day),name:s.name,subscriptionId:s.id,scheduledAt:day,chargedAt:day,amount,expectedAmount:amount,currency:s.currency,status:"PLANNED",projected:true});
   }
   if(!s.autoRenew)break;
  }
 }
 return rows.sort((a,b)=>b.chargedAt.localeCompare(a.chargedAt)||a.name.localeCompare(b.name));
}
