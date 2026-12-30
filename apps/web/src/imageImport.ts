import {explicitAmount,type Candidate} from "./gmail.ts";

export type ImageCandidate=Candidate & {renewalHint?:string;nextCharge?:string;dateInferred?:boolean};
const clean=(s:string)=>s.replace(/\s+/g," ").trim();
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const ignore=/^(?:suscripciones|subscriptions|activas?|active|inactivas?|inactive|expiradas?|expired|canceladas?|cancelled|gestionar suscripciones|manage subscriptions|google play|app store|apple account|cuenta de apple)$/i;
const renewal=/^(?:se renueva|renovaci[oó]n|pr[oó]xim[oa] (?:cobro|pago|facturaci[oó]n)|renews?|next (?:billing|payment|charge|renewal)|expires?|vence|caduca)/i;
const moneyLine=/^(?:(?:precio|price|importe|amount|valor|charged|cobrado)\s*[:=]?\s*)?(?:COP|USD|EUR|MXN|GBP|CAD|BRL|PEN|CLP|US\$|COL\$|CO\$|MX\$|CA\$|R\$|S\/|[€£$]|\d)/i;
const nonItem=/^(?:subtotal|total|tax|iva|impuesto|discount|descuento|order|pedido|invoice|factura|receipt|recibo|payment|pago|billing|facturaci[oó]n|gracias|thank|from|de:|to:|para:|subject|asunto|date|fecha|direcci[oó]n|address|tarjeta|card|m[eé]todo|method|support|ayuda)\b/i;
const freq=(s:string)=>/semiannual|semi-annual|semestral|6\s*(?:months|meses)/i.test(s)?"SEMIANNUAL":/quarterly|trimestral|3\s*(?:months|meses)/i.test(s)?"QUARTERLY":/annual|yearly|anual|per year|cada año|\/(?:yr|year|año)\b|12\s*(?:months|meses)|1\s*(?:year|año)/i.test(s)?"YEARLY":/weekly|semanal|per week/i.test(s)?"WEEKLY":/monthly|mensual|per month|por mes|cada mes|1\s*(?:month|mes)\b|\/(?:mo|month|mes)\b/i.test(s)?"MONTHLY":"";
const category=(s:string)=>/icloud|hosting|godaddy|hostinger|domain|dominio|google one/i.test(s)?"CLOUD":/netflix|spotify|disney|prime video|apple music|youtube/i.test(s)?"ENTERTAINMENT":/clover|fitness|health|salud/i.test(s)?"HEALTH":/chatgpt|openai|anthropic|gemini/i.test(s)?"AI":"OTHER";
const nameSafe=(s:string)=>s.length>=2&&s.length<=100&&!ignore.test(s)&&!nonItem.test(s)&&!renewal.test(s)&&!/@|https?:\/\/|^\d+\b/.test(s)&&/[\p{L}]/u.test(s)&&!explicitAmount(s).amount;
const months:Record<string,number>={enero:1,january:1,febrero:2,february:2,marzo:3,march:3,abril:4,april:4,mayo:5,may:5,junio:6,june:6,julio:7,july:7,agosto:8,august:8,septiembre:9,september:9,octubre:10,october:10,noviembre:11,november:11,diciembre:12,december:12,ene:1,jan:1,feb:2,mar:3,abr:4,apr:4,jun:6,jul:7,ago:8,aug:8,sep:9,sept:9,set:9,oct:10,nov:11,dic:12,dec:12};
function iso(y:number,m:number,d:number){if(!Number.isInteger(m)||!Number.isInteger(d)||y<2000||y>2100||m<1||m>12||d<1||d>31)return "";const date=new Date(Date.UTC(y,m-1,d));return date.getUTCMonth()===m-1&&date.getUTCDate()===d?date.toISOString().slice(0,10):""}
export function fullRenewalDate(s:string):string{
 if(!renewal.test(s))return "";
 const compact=s.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);if(compact)return iso(+compact[1],+compact[2],+compact[3]);
 const spanish=norm(s).match(/\b(\d{1,2})\s+de\s+([a-z]+)\s+de(?:l)?\s+(20\d{2})\b/);if(spanish)return iso(+spanish[3],months[spanish[2]],+spanish[1]);
 const english=norm(s).match(/\b([a-z]+)\s+(\d{1,2})(?:,)?\s+(20\d{2})\b/);return english?iso(+english[3],months[english[1]],+english[2]):"";
}
// A screenshot without a year describes a calendar day/month, not a historical charge.
 // Use the device's local calendar and the next matching occurrence; allow confirmation/editing.
function localToday(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
export function suggestRenewalDate(hint:string,today=localToday()):{nextCharge:string;dateInferred:boolean}{
 const exact=fullRenewalDate(hint);
 if(exact)return {nextCharge:exact,dateInferred:false};
 const empty={nextCharge:"",dateInferred:false};
 // If the image explicitly shows a year, do not silently replace an invalid full date.
 if(!renewal.test(hint)||/\b\d{4}\b/.test(hint))return empty;
 const text=norm(hint);
 const spanish=text.match(/\b(\d{1,2})\s+de\s+([a-z]+)\b/);
 const english=text.match(/\b([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
 const month=spanish?months[spanish[2]]:english?months[english[1]]:undefined;
 const day=spanish?Number(spanish[1]):english?Number(english[2]):0;
 if(!month||!day||!/^20\d{2}-\d{2}-\d{2}$/.test(today))return empty;
 const year=Number(today.slice(0,4));
 // Restrict to the current and next year; rare dates with no valid occurrence remain unfilled.
 for(const candidateYear of [year,year+1]){
  const nextCharge=iso(candidateYear,month,day);
  if(nextCharge&&nextCharge>=today)return {nextCharge,dateInferred:true};
 }
 return empty;
}
// Price rows are independent. Never distribute a receipt's grand total across several products.
export function parseImageText(raw:string,today=localToday()):ImageCandidate[]{
 const lines=raw.slice(0,40000).split(/\n+/).map(clean).filter(Boolean);
 const out:ImageCandidate[]=[];
 let pending:string[]=[], inactive=false;
 const emit=(name:string,plan:string,value:{amount:string;currency:string},detail:string,hint:string,invoiceOnly=false)=>{
  if(!nameSafe(name)||out.length>=30)return;
  out.push({name,plan:plan.slice(0,100),category:category(name),...value,frequency:freq(detail),date:"",...suggestRenewalDate(hint,today),renewalHint:hint.slice(0,120)||undefined,invoiceOnly});
 };
 for(let i=0;i<lines.length;i++){
  const l=lines[i];
  if(/^(?:inactivas?|inactive|expiradas?|expired|canceladas?|cancelled)$/i.test(l)){inactive=true;pending=[];continue}
  if(/^(?:activas?|active)$/i.test(l)){inactive=false;pending=[];continue}
  if(ignore.test(l)){pending=[];continue}
  if(inactive)continue;
  if(renewal.test(l)){pending=[];continue}
  if(nonItem.test(l)){pending=[];continue}
  const value=explicitAmount(l);
  if(value.amount && moneyLine.test(l)){
   // Only rows preceded by a distinct service title; surrounding details can be reviewed.
   const group=pending.slice(-4);pending=[];
   const hint=renewal.test(lines[i+1]||"")?lines[i+1]:"";
   const labeled=group.findIndex(s=>/^(?:service|product|item|app|servicio|producto|aplicaci[oó]n)\s*:/i.test(s));
   let title=labeled>=0?group[labeled].split(/:\s*/).slice(1).join(": "):group[0]||"";
   let plan=labeled>=0?group.slice(labeled+1).join(" "):group.slice(1).join(" ");
   // Wrapped title followed by explicit plan (e.g. Screens 5: VNC / Escritorio / Suscripción mensual).
   if(labeled<0&&group.length===3&&freq(group[2])&&!freq(group[1])&&!/premium|plan|care|\b(?:GB|TB)\b/i.test(group[1])){
    title=group.slice(0,2).join(" ");plan=group[2];
   }
   if(title&&nameSafe(title)&&(hint||freq(group.join(" ")+" "+l)||/\b(?:suscripciones|subscriptions|activas|active)\b/i.test(raw)||labeled>=0)){
    emit(title,plan,value,group.join(" ")+" "+l,hint,!hint&&!freq(group.join(" ")+" "+l));
   }
   continue;
  }
  if(nameSafe(l)||freq(l)&&!explicitAmount(l).amount||/^\d+(?:[.,]\d+)?\s*(?:GB|TB)\b/i.test(l))pending.push(l);else pending=[];
 }
 // For invoice screenshots, only propose a single explicitly labeled item or a recognized merchant.
 // Ambiguous multi-line totals and one-time purchases require manual review.
 if(!out.length&&/\b(?:invoice|factura|receipt|recibo|payment|pago|cobro|billing)\b/i.test(raw)&&!/payment failed|pago rechazado|refund|reembolso|cancelled|cancelad[ao]/i.test(raw)){
  const labeled=lines.map(l=>l.match(/^(?:service|product|item|app|servicio|producto|aplicaci[oó]n|descripci[oó]n)\s*:\s*(.+)$/i)?.[1]).filter((s):s is string=>!!s&&nameSafe(s));
  const known=lines.find(l=>/^(?:Netflix|Spotify|iCloud\+|Apple Music|Google One|YouTube Premium|GoDaddy|Hostinger|ChatGPT|OpenAI|Canva|Adobe|GitHub|Vercel|Railway)(?:\s*[:·-]\s*[^\n]+)?$/i.test(l));
  const title=labeled.length===1?labeled[0]:labeled.length===0?known:"";
  if(title){const value=explicitAmount(raw);if(value.amount){const hint=lines.find(l=>renewal.test(l))||"";emit(title,"",value,raw,hint,!freq(raw));}}
 }
 const unique=new Map<string,ImageCandidate>();
 for(const c of out){const key=norm(c.name);const prev=unique.get(key);if(!prev)unique.set(key,c);else if(prev.amount!==c.amount||prev.currency!==c.currency)unique.set(key,{...prev,amount:"",currency:""});}
 return [...unique.values()];
}
const normalizedName=(s:string)=>norm(s).replace(/^apple\s*[·:–-]\s*/,"").replace(/[^a-z0-9]+/g," ").trim();
function serviceKey(s:string){
 const n=normalizedName(s);
 if(/^(?:apple storage|icloud|icloud storage)(?:\b|$)/.test(n))return "icloud";
 if(/^(?:tp link )?tapo(?:\b|$)/.test(n))return "tapo";
 if(/^screens 5\b/.test(n))return "screens 5";
 if(/^clover period tracker\b|^clover premium\b/.test(n))return "clover";
 return n;
}
export function findImageDuplicates<T extends {name:string;plan?:string|null}>(c:ImageCandidate,subs:T[]):T[]{
 const key=serviceKey(c.name);
 return subs.filter(s=>serviceKey(s.name)===key);
}
