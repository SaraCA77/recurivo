export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export type Candidate = {name:string; category:string; amount:string; currency:string; frequency:string; date:string};
type Part = {mimeType?:string;filename?:string;body?:{data?:string};parts?:Part[];headers?:{name:string;value:string}[]};
export type Message = {internalDate?:string;payload?:Part};
const vendors: [string,string,string[]][] = [
 ["Netflix","ENTERTAINMENT",["netflix.com"]],["Spotify","ENTERTAINMENT",["spotify.com"]],["YouTube","ENTERTAINMENT",["youtube.com"]],["Apple","ENTERTAINMENT",["apple.com"]],["Microsoft","SOFTWARE",["microsoft.com"]],["GitHub","SOFTWARE",["github.com"]],["OpenAI","AI",["openai.com"]],["Anthropic","AI",["anthropic.com"]],["Google","CLOUD",["google.com"]],["Adobe","SOFTWARE",["adobe.com"]],["Canva","SOFTWARE",["canva.com"]],["Disney+","ENTERTAINMENT",["disneyplus.com"]],["Notion","SOFTWARE",["notion.so","makenotion.com"]],["Vercel","CLOUD",["vercel.com"]],["Railway","CLOUD",["railway.com","railway.app"]],["Amazon","ENTERTAINMENT",["amazon.com","primevideo.com"]],["Platzi","EDUCATION",["platzi.com"]]
];
const recurring = /subscription|suscripci[oó]n|renewal|renovaci[oó]n|recurring|recurrente|membership|membres[ií]a|plan mensual|monthly plan|annual plan|plan anual|billing period|per[ií]odo de facturaci[oó]n/i;
const receipt = /invoice|factura|receipt|recibo|payment|pago|charge|cobro|billing|facturaci[oó]n/i;
function htmlText(s:string):string{
 const entities:Record<string,string>={nbsp:" ",thinsp:" ",ensp:" ",emsp:" ",amp:"&",dollar:"$",euro:"€",pound:"£",lt:"<",gt:">",quot:'"',apos:"'"};
 return s.replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1>/gi," ")
  .replace(/<!--[^]*?-->/g," ")
  .replace(/<\/?(?:br|p|div|tr|li|table|h[1-6])\b[^>]*>/gi,"\n")
  .replace(/<[^>]*>/g," ")
  .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(full,key:string)=>{
   if(key[0]!=="#")return entities[key.toLowerCase()]??full;
   const n=key[1].toLowerCase()==="x"?parseInt(key.slice(2),16):Number(key.slice(1));
   return Number.isInteger(n)&&n>=0&&n<=0x10ffff?String.fromCodePoint(n):" ";
  });
}
function textOf(p:Part|undefined):string {
 if(!p||p.filename) return "";
 if(p.parts?.length)return p.parts.map(textOf).filter(Boolean).join("\n").slice(0,60000);
 if(!p.body?.data||!["text/plain","text/html"].includes(p.mimeType||""))return "";
 try {
  const bytes=Uint8Array.from(atob(p.body.data.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
  const s=new TextDecoder().decode(bytes).slice(0,40000);
  return p.mimeType==="text/html"?htmlText(s):s;
 }catch{return "";}
}
const codes="COP|USD|EUR|MXN|GBP|CAD|BRL|PEN|CLP";
const symbolCurrencies:Record<string,string>={"US$":"USD","U$S":"USD","COL$":"COP","CO$":"COP","MX$":"MXN","CA$":"CAD","CL$":"CLP","R$":"BRL","S/":"PEN","€":"EUR","£":"GBP"};
// Bare "$" is deliberately ambiguous in Colombia and other countries.
const marker=String.raw`(?:\b(?:${codes})\b(?:[ \t]*\$)?|\b(?:US\$|U\$S|COL\$|CO\$|MX\$|CA\$|C\$|CL\$|R\$|S\/\.?)|[€£$])`;
// Keep grouped digits and decimal separators, not adjacent independent numbers.
const number=String.raw`(?:\d{1,3}(?:[., '’]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)`;
const paid=String.raw`(?:amount\s+(?:paid|charged|billed)|total\s+(?:paid|charged|billed)|(?:payment|invoice|order|grand)\s+total|total\s+(?:a\s+pagar|pagado|cobrado|facturado|de\s+la\s+factura|con\s+impuestos)|(?:valor|monto|importe)\s+(?:total|pagado|cobrado|facturado)|(?:payment|charge)\s+amount|(?:tu\s+)?(?:pago|cobro)\s+(?:de|por)|amount\s+due|saldo\s+a\s+pagar|total|importe|valor\s+de\s+la\s+suscripci[oó]n|precio\s+de\s+la\s+suscripci[oó]n)`;
function normalizeAmount(raw:string):string{
 const clean=raw.replace(/[ '’]/g,"");
 const decimal=clean.match(/[.,](\d{1,2})$/);
 const normalized=decimal?clean.slice(0,-decimal[0].length).replace(/[.,]/g,"")+"."+decimal[1]:clean.replace(/[.,]/g,"");
 const n=Number(normalized);
 return Number.isFinite(n)&&n>=0&&n<1e12?String(n):"";
}
function currencyOf(raw:string,key:string):string{
 const value=raw.toUpperCase().replace(/\s|\./g,"").replace(/^(COP|USD|EUR|MXN|GBP|CAD|BRL|PEN|CLP)\$$/,"$1");
 if(new RegExp("^(?:"+codes+")$").test(value))return value;
 return symbolCurrencies[value]||key;
}
export function explicitAmount(input:string):{currency:string;amount:string}{
 const s=input.replace(/[\u00a0\u202f\u2007]/g," ").replace(/[ \t]+/g," ");
 const declared=[...s.matchAll(new RegExp(String.raw`\b(?:currency|moneda|divisa)\s*[:=]?\s*(${codes})\b`,"gi"))].map(m=>m[1].toUpperCase());
 const key=new Set(declared).size===1?declared[0]:"";
 const found:{amount:string;currency:string;score:number}[]=[];
 function add(value:string,mark:string,index:number,end:number,base:number){
  const amount=normalizeAmount(value);if(!amount)return;
  const prefix=s.slice(Math.max(0,index-85),index);
  const suffix=s.slice(end,end+60);
  if(/^\s*(?:%|\d|[/-]\d)/.test(suffix))return;
  // Negative/refunded, subtotal/tax/discount and price comparisons are not totals.
  if(/[-−]\s*$/.test(prefix)||/\b(?:sub\s*total|tax|iva|impuesto[s]?|discount|descuento|ahorro|savings|refund|reembolso|shipping|env[ií]o)\s*[:=]?\s*$/i.test(prefix))return;
  const label=new RegExp(String.raw`\b(${paid})\s*[:=–-]?\s*$`,"i").exec(prefix);
  const trailing=new RegExp(String.raw`^\s*(?:\(\s*)?(?:por\s+mes|per\s+month|al\s+mes|\/mo\b|\/mes\b|monthly|mensual)`,"i").test(suffix);
  let score=base+(label?(label[1].toLowerCase()==="total"?14:20):0)+(trailing?5:0);
  const currency=currencyOf(mark,key);
  if(currency)score+=2;
  if(/\b(?:next|pr[oó]xim[oa]|estimated|estimad[oa]|upcoming)\s+(?:payment|cobro|pago|charge|total)\s*[:=]?\s*$/i.test(prefix))score-=10;
  if(score>0)found.push({amount,currency,score});
 }
 // Prefix and suffix forms independently avoid losing the next amount to a greedy match.
 for(const m of s.matchAll(new RegExp(String.raw`(${marker})\s*(${number})(?![\d.,])`,"gi"))) {
  // If an explicit code immediately follows "$", it resolves the currency.
  const end=m.index!+m[0].length;
  const after=s.slice(end).match(new RegExp(String.raw`^[ \t]*(${codes})\b`,"i"));
  add(m[2],after?.[1]||m[1],m.index!,end,4);
 }
 for(const m of s.matchAll(new RegExp(String.raw`(?<![\d.,])(${number})[ \t]*(${marker})`,"gi")))add(m[1],m[2],m.index!,m.index!+m[0].length,4);
 // Some invoices provide only a numeric total and a separate currency label.
 for(const m of s.matchAll(new RegExp(String.raw`\b(${paid})\s*[:=–-]?\s*(${number})(?![\d.,])`,"gi"))) {
  const pos=m.index!+m[0].lastIndexOf(m[2]),end=m.index!+m[0].length;
  if(new RegExp(String.raw`^[ \t]*(${marker})`,"i").test(s.slice(end)))continue;
  if(!/[.,]/.test(m[2])&&!key)continue;
  add(m[2],"",pos,end,1);
 }
 if(!found.length)return {currency:key,amount:""};
 found.sort((a,b)=>b.score-a.score);
 const top=found[0],ties=found.filter(x=>x.score===top.score);
 // Conflicting top-ranked totals require the user to fill the amount.
 if(ties.some(x=>x.amount!==top.amount||x.currency!==top.currency))return {currency:key,amount:""};
 return {amount:top.amount,currency:top.currency};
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
 const frequency=/semiannual|semi-annual|semestral/i.test(all)?"SEMIANNUAL":/annual|yearly|anual|per year|cada año/i.test(all)?"YEARLY":/quarterly|trimestral/i.test(all)?"QUARTERLY":/weekly|semanal/i.test(all)?"WEEKLY":/monthly|mensual|per month|cada mes/i.test(all)?"MONTHLY":"";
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
 for(const c of candidates.sort((a,b)=>b.date.localeCompare(a.date))){const k=c.name.toLowerCase()+"|"+c.currency;if(!unique.has(k)||(!unique.get(k)!.amount&&c.amount))unique.set(k,c);}
 const matches=[...unique.values()];
 return {candidates:matches.filter(c=>c.amount||c.currency||!matches.some(x=>x.name.toLowerCase()===c.name.toLowerCase()&&!!x.amount)),scanned:ids.length,limited:!!list.nextPageToken};
}
