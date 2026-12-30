import {monthlyFactor,personalCost,type ReviewSub} from "./sharing.ts";
export type ActualCharge={id:string;amount:string;expectedAmount:string;currency:string;chargedAt:string;status:string};
export type InsightSub=ReviewSub&{nextCharge:string;shareWith?:string|null;charges:ActualCharge[]};
export type PriceSignal={kind:"increase"|"duplicate"|"unexpected";sub:InsightSub;charge:ActualCharge;previous?:ActualCharge;delta:number};
export function signals(subs:InsightSub[]):PriceSignal[]{
 const result:PriceSignal[]=[];
 for(const sub of subs){
  const actual=sub.charges.filter(c=>["INVOICED","CONFIRMED"].includes(c.status)&&Number(c.amount)>0).sort((a,b)=>a.chargedAt.slice(0,10).localeCompare(b.chargedAt.slice(0,10)));
  const seen=new Set<string>();
  for(const [i,c] of actual.entries()){
   const date=c.chargedAt.slice(0,10), key=date+"|"+c.currency+"|"+Number(c.amount);
   if(seen.has(key)){result.push({kind:"duplicate",sub,charge:c,delta:0});continue}
   seen.add(key);
   const prev=actual.slice(0,i).reverse().find(p=>p.currency===c.currency&&p.chargedAt.slice(0,10)<date);
   if(prev&&Number(c.amount)>Number(prev.amount))result.push({kind:"increase",sub,charge:c,previous:prev,delta:Number(c.amount)-Number(prev.amount)});
   if(Number(c.amount)>Number(c.expectedAmount))result.push({kind:"unexpected",sub,charge:c,delta:Number(c.amount)-Number(c.expectedAmount)});
  }
 }
 return result.sort((a,b)=>b.charge.chargedAt.localeCompare(a.charge.chargedAt));
}
export function sumMonthly(subs:ReviewSub[]):Record<string,number>{const totals:Record<string,number>={};for(const s of subs)if(s.status==="ACTIVE"){totals[s.currency]=(totals[s.currency]||0)+personalCost(s)*(monthlyFactor[s.frequency]||0);}return totals;}
export function splitContribution(s:InsightSub):string[]{
 const scale=["COP","CLP"].includes(s.currency)?1:100;
 if(s.shareMode==="MEMBER")return [String(personalCost(s))];
 const n=Math.max(1,(s.shareCount||2)-1),units=Math.max(0,Math.round((Number(s.amount)-personalCost(s))*scale));
 return Array.from({length:n},(_,i)=>String((Math.floor(units/n)+(i<units%n?1:0))/scale));
}
