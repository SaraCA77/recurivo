export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export type Candidate = {name:string; category:string; amount:string; currency:string; frequency:string; date:string};
type Part = {mimeType?:string;filename?:string;body?:{data?:string};parts?:Part[];headers?:{name:string;value:string}[]};
export type Message = {internalDate?:string;payload?:Part};
const vendors: [string,string,string[]][] = [
 ["Netflix","ENTERTAINMENT",["netflix.com"]],["Spotify","ENTERTAINMENT",["spotify.com"]],["YouTube","ENTERTAINMENT",["youtube.com"]],["Apple","ENTERTAINMENT",["apple.com"]],["Microsoft","SOFTWARE",["microsoft.com"]],["GitHub","SOFTWARE",["github.com"]],["OpenAI","AI",["openai.com"]],["Anthropic","AI",["anthropic.com"]],["Google","CLOUD",["google.com"]],["Adobe","SOFTWARE",["adobe.com"]],["Canva","SOFTWARE",["canva.com"]],["Disney+","ENTERTAINMENT",["disneyplus.com"]],["Notion","SOFTWARE",["notion.so","makenotion.com"]],["Vercel","CLOUD",["vercel.com"]],["Railway","CLOUD",["railway.com","railway.app"]],["Amazon","ENTERTAINMENT",["amazon.com","primevideo.com"]],["Platzi","EDUCATION",["platzi.com"]]
];
const recurring = /subscription|suscripci[oó]n|renewal|renovaci[oó]n|recurring|recurrente|membership|membres[ií]a|plan mensual|monthly plan|annual plan|plan anual|billing period|per[ií]odo de facturaci[oó]n/i;
const receipt = /invoice|factura|receipt|recibo|payment|pago|charge|cobro|billing|facturaci[oó]n/i;
function textOf(p:Part|undefined):string {
 if(!p||p.filename) return "";
 if(p.parts?.length){const plain=p.parts.filter(x=>x.mimeType==="text/plain");return (plain.length?plain:p.parts).map(textOf).join("\n").slice(0,25000);}
 if(!p.body?.data||!["text/plain","text/html"].includes(p.mimeType||""))return "";
 try {
  const bytes=Uint8Array.from(atob(p.body.data.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
  let s=new TextDecoder().decode(bytes).slice(0,40000);
  if(p.mimeType==="text/html")s=s.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/&#36;|&dollar;/gi,"$");
  return s;
 }catch{return "";}
}
function explicitAmount(s:string):{currency:string;amount:string}{
 const re=/(?:\b(COP|USD|EUR|MXN|GBP|CAD|BRL|PEN|CLP)\s*\$?\s*([0-9]+(?:[.,][0-9]+)*)|([0-9]+(?:[.,][0-9]+)*)\s*(COP|USD|EUR|MXN|GBP|CAD|BRL|PEN|CLP)\b)/gi;
 // Prefer a total line, and do not infer the currency of a bare dollar sign.
 const m=[...s.matchAll(re)];
 const preferred=m.find(x=>/total|amount paid|importe|valor pagado/i.test(s.slice(Math.max(0,(x.index||0)-35),x.index)));
 const x=preferred||m[0];if(!x)return {currency:"",amount:""};
 const currency=(x[1]||x[4]).toUpperCase(),raw=x[2]||x[3];
 const sep=raw.match(/[.,](\d{1,2})$/);
 const normalized=sep?raw.slice(0,-sep[0].length).replace(/[.,]/g,"")+"."+sep[1]:raw.replace(/[.,]/g,"");
 const n=Number(normalized);return {currency,amount:Number.isFinite(n)&&n>=0&&n<1e12?String(n):""};
}
export function parseMessage(m:Message):Candidate|null{
 const h=(name:string)=>m.payload?.headers?.find(x=>x.name.toLowerCase()===name)?.value||"";
 const from=h("from"),subject=h("subject"),domain=from.match(/@([a-z0-9.-]+)/i)?.[1]?.toLowerCase()||"";
 const vendor=vendors.find(v=>v[2].some(d=>domain===d||domain.endsWith("."+d)));
 const body=textOf(m.payload),all=subject+"\n"+body;
 // Exclude generic purchases, marketing and card alerts without recurring evidence.
 if(!recurring.test(all)||!receipt.test(all))return null;
 if(/cancel(?:led|lation)|cancelad[ao]|payment failed|pago rechazado|refund|reembolso/i.test(subject))return null;
 const sender=from.split("<")[0].trim().replace(/^["']|["']$/g,"");
 const name=(vendor?.[0]||sender||domain).slice(0,100);if(!name||!domain)return null;
 const frequency=/annual|yearly|anual|per year|cada año/i.test(all)?"YEARLY":/quarterly|trimestral/i.test(all)?"QUARTERLY":/weekly|semanal/i.test(all)?"WEEKLY":/semiannual|semestral/i.test(all)?"SEMIANNUAL":/monthly|mensual|per month|cada mes/i.test(all)?"MONTHLY":"";
 const time=Number(m.internalDate),date=Number.isFinite(time)&&time>0?new Date(time).toISOString().slice(0,10):"";
 return {name,category:vendor?.[1]||"OTHER",...explicitAmount(all),frequency,date};
}
export async function scanGmail(token:string,signal:AbortSignal):Promise<{candidates:Candidate[];scanned:number;limited:boolean}>{
 const base="https://gmail.googleapis.com/gmail/v1/users/me";
 async function get<T>(path:string):Promise<T>{
  const res=await fetch(base+path,{headers:{Authorization:"Bearer "+token},signal,cache:"no-store"});
  if(!res.ok)throw new Error("GMAIL_"+res.status);
  return res.json();
 }
 const query='newer_than:90d {subject:invoice subject:receipt subject:subscription subject:renewal subject:factura subject:recibo subject:suscripción subject:renovación subject:cobro subject:payment subject:pago}';
 const list=await get<{messages?:{id:string}[];nextPageToken?:string}>("/messages?"+new URLSearchParams({q:query,maxResults:"50",fields:"messages(id),nextPageToken"}));
 const ids=list.messages||[],candidates:Candidate[]=[];
 for(let i=0;i<ids.length;i+=4){
  const batch=await Promise.all(ids.slice(i,i+4).map(x=>get<Message>("/messages/"+encodeURIComponent(x.id)+"?format=full")));
  for(const m of batch){const c=parseMessage(m);if(c)candidates.push(c);}
 }
 const unique=new Map<string,Candidate>();
 for(const c of candidates.sort((a,b)=>b.date.localeCompare(a.date))){const k=c.name.toLowerCase()+"|"+c.currency;if(!unique.has(k))unique.set(k,c);}
 return {candidates:[...unique.values()],scanned:ids.length,limited:!!list.nextPageToken};
}
