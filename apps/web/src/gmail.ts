export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export type Candidate = {name:string; category:string; amount:string; currency:string; frequency:string; date:string; provider?:string; invoiceOnly?:boolean; invoiceTotal?:boolean; plan?:string};
type Part = {mimeType?:string;filename?:string;body?:{data?:string};parts?:Part[];headers?:{name:string;value:string}[]};
export type Message = {internalDate?:string;payload?:Part};
const vendors: [string,string,string[]][] = [
 ["Netflix","ENTERTAINMENT",["netflix.com"]],["Spotify","ENTERTAINMENT",["spotify.com"]],["YouTube","ENTERTAINMENT",["youtube.com"]],["Apple","ENTERTAINMENT",["apple.com"]],["GoDaddy","CLOUD",["godaddy.com"]],["Hostinger","CLOUD",["hostinger.com","hostinger.es","hostinger.com.br"]],["Microsoft","SOFTWARE",["microsoft.com"]],["GitHub","SOFTWARE",["github.com"]],["OpenAI","AI",["openai.com"]],["Anthropic","AI",["anthropic.com"]],["Google","CLOUD",["google.com"]],["Adobe","SOFTWARE",["adobe.com"]],["Canva","SOFTWARE",["canva.com"]],["Disney+","ENTERTAINMENT",["disneyplus.com"]],["Notion","SOFTWARE",["notion.so","makenotion.com"]],["Vercel","CLOUD",["vercel.com"]],["Railway","CLOUD",["railway.com","railway.app"]],["Amazon","ENTERTAINMENT",["amazon.com","primevideo.com"]],["Platzi","EDUCATION",["platzi.com"]]
];
const recurring = /auto.?renew|renews|renewed|se renueva|renovaci[oó]n autom[aá]tica|subscription|suscripci[oó]n|renewal|renovaci[oó]n|recurring|recurrente|membership|membres[ií]a|plan mensual|monthly plan|annual plan|plan anual|billing period|per[ií]odo de facturaci[oó]n/i;
const receipt = /order confirmation|confirmaci[oó]n de pedido|comprobante|invoice|factura|receipt|recibo|payment|pago|charge|cobro|billing|facturaci[oó]n/i;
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
const frequencyOf=(text:string)=>
 /semiannual|semi-annual|semestral|6\s*months|6\s*meses/i.test(text)?"SEMIANNUAL":
 /annual|yearly|anual|per year|cada año|12\s*(?:months|meses)|1\s*(?:year|año)/i.test(text)?"YEARLY":
 /quarterly|trimestral|3\s*(?:months|meses)/i.test(text)?"QUARTERLY":
 /weekly|semanal/i.test(text)?"WEEKLY":/monthly|mensual|per month|por mes|cada mes|1\s*(?:month|mes)\b|\/mo\b/i.test(text)?"MONTHLY":"";
const cleanName=(s:string)=>s.replace(/[\u0000-\u001f\u007f]/g," ").replace(/\s+/g," ").trim().slice(0,100);
const appleProducts:[RegExp,string,string][]=[
 [/\biCloud\s*\+|\biCloud\s+(?:storage|almacenamiento)|\biCloud\s+\d+\s*(?:GB|TB)/i,"iCloud+","CLOUD"],
 [/\bApple\s+Music\b/i,"Apple Music","ENTERTAINMENT"],
 [/\bApple\s+One\b/i,"Apple One","ENTERTAINMENT"],
 [/\bApple\s+TV\s*\+|\bApple\s+TV\b/i,"Apple TV+","ENTERTAINMENT"],
 [/\bApple\s+Arcade\b/i,"Apple Arcade","ENTERTAINMENT"],
 [/\bApple\s+Fitness\s*\+?/i,"Apple Fitness+","HEALTH"],
 [/\bApple\s+News\s*\+/i,"Apple News+","ENTERTAINMENT"],
];
const hostingProduct=/\b(?:web hosting|cloud hosting|wordpress hosting|managed wordpress|premium hosting|business hosting|hosting premium|hosting empresarial|hosting web|web hosting plus|essential hosting|hosting|domain registration|domain renewal|domain protection|registro de dominio|renovaci[oó]n de dominio|protecci[oó]n de dominio|digital certificate|ssl certificate|certificado ssl|ssl|professional email|correo profesional|business email|email hosting|website builder|creador de sitios web|website security|seguridad web|vps|email essentials|microsoft 365|domain|dominio)\b/i;
const hostingDomains=/\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com(?:\.co|\.mx|\.br)?|net|org|co|io|app|dev|tech|online|site|store|es|info|xyz|me|cloud|ai|biz|gov|edu|uk)\b/gi;
const strongTotal=/^(?:grand\s+total|payment\s+total|invoice\s+total|order\s+total|amount\s+(?:paid|due|charged)|(?:valor|monto|importe)\s+total|total(?:\s+(?:pagado|cobrado|a\s+pagar|facturado|due|paid))?)\b/i;
const ignoreLine=/^(?:subtotal|tax\b|iva\b|impuesto|discount|descuento|shipping|env[ií]o|refund|reembolso|invoice\s+(?:number|no\.?|#)|n[uú]mero\s+de\s+factura|order\s+(?:number|no\.?|#)|payment\s+method|m[eé]todo\s+de\s+pago|billing\s+address|direcci[oó]n|apple\s+(?:id|account)|account\b|copyright|support\b|ayuda\b|terms\b|privacy\b|unsubscribe\b)/i;
const lineLabel=/^(?:product(?:\s+name)?|item|description|service|plan|subscription|app(?:\s+name)?|producto|art[ií]culo|descripci[oó]n|servicio|nombre\s+del\s+producto|suscripci[oó]n|aplicaci[oó]n)\s*[:–-]\s*(.+)$/i;
function trimPrice(s:string):string{
 return cleanName(s.replace(new RegExp(String.raw`\s+(?:${marker})\s*${number}.*$`,"i"),"").replace(new RegExp(String.raw`\s+${number}\s*(?:${marker}).*$`,"i"),"").replace(/\s*\((?:monthly|annual|yearly|weekly|mensual|anual|semanal|subscription|suscripci[oó]n)(?:[^)]*)\)\s*$/i,"").replace(/\s+(?:monthly|yearly|annual|mensual|anual)\s*$/i,""));
}
function itemRows(provider:string,body:string):{index:number;name:string;category:string}[]{
 const lines=body.split(/\n+/).map(s=>s.replace(/[\u00a0\u202f]/g," ").replace(/\s+/g," ").trim()).filter(Boolean);
 const rows:{index:number;name:string;category:string}[]=[];
 const skip=/^(?:subscription|suscripci[oó]n|monthly|mensual|annual|anual|yearly|renews|renovaci[oó]n|payment|pago|invoice|factura|receipt|recibo|order|pedido|thank|gracias|your\b|tu\b|su\b|apple$|godaddy$|hostinger$|app store$|total\b|price\b|precio\b|quantity\b|cantidad\b)/i;
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(line.length>220||ignoreLine.test(line)||strongTotal.test(line))continue;
  const labeled=line.match(lineLabel)?.[1];
  let name="",category=provider==="Apple"?"SOFTWARE":"CLOUD";
  if(provider==="Apple"){
   const known=appleProducts.find(([pattern])=>pattern.test(line));
   if(known){name=known[1];category=known[2];}
   else if(labeled&&!skip.test(labeled))name=trimPrice(labeled);
   else {
    // Apple often puts the app name on the row directly above the subscription description.
    const next=lines[i+1]||"";
    if(!skip.test(line)&&!ignoreLine.test(line)&&!explicitAmount(line).amount&&line.length<=100&&/^(?:subscription|suscripci[oó]n|monthly subscription|annual subscription|suscripci[oó]n mensual|suscripci[oó]n anual|renews\b|se renueva\b)/i.test(next))name=trimPrice(line);
    else if(!skip.test(line)&&/\((?:monthly|yearly|annual|mensual|anual)\)/i.test(line))name=trimPrice(line);
   }
  }else if(provider==="GoDaddy"||provider==="Hostinger"){
   const source=labeled||line;
   const product=source.match(hostingProduct);
   // Don't treat footer links, support links or marketing claims as products.
   if(product&&source.length<=130&&(labeled||product.index!<35)&&!/^(?:your\b|tu\b|su\b|thank\b|gracias\b|invoice\b|factura\b|receipt\b|recibo\b|total\b)/i.test(source)&&!/\b(?:contact|support|help|ayuda|soporte|click|sign in|inicia sesi[oó]n|visit|visita|learn|conoce|oferta|offer|save|ahorra|buy now|compra ahora)\b/i.test(source)){
    name=trimPrice(source);
    const domain=[...source.matchAll(hostingDomains)].map(x=>x[0]).find(d=>!/(?:^|\.)(?:godaddy|hostinger)\./i.test(d));
    // A product can have its domain in the next row.
    const next=lines[i+1]||"";
    const nextDomain=next.length<100&&!next.includes("@")&&!/https?:\/\//i.test(next)?[...next.matchAll(hostingDomains)].map(x=>x[0]).find(d=>!/(?:^|\.)(?:godaddy|hostinger)\./i.test(d)):undefined;
    if(!domain&&nextDomain&&!ignoreLine.test(next)&&!strongTotal.test(next)&&(!hostingProduct.test(next)||/^(?:domain|dominio)\s*:/i.test(next)))name+=" · "+nextDomain;
   }else if(labeled&&!skip.test(labeled)&&labeled.length<=100)name=trimPrice(labeled);
   else if(/^(?:domain|dominio)\s*[:–-]\s*/i.test(line))name=trimPrice(line);
   if(name&&rows.at(-1)?.index===i-1&&rows.at(-1)?.name.includes(name.replace(/^(?:domain|dominio)\s*:\s*/i,"")))continue;
  }else if(labeled&&!skip.test(labeled)&&labeled.length<=100){name=trimPrice(labeled);category="OTHER";}
  // Require a useful short item, not a sentence, a URL, or a payment identifier.
  if(!name||name.length<2||name.length>100||/https?:\/\/|@|\b(?:invoice|factura|receipt|recibo)\s*(?:#|number|n[uú]mero)|^\d+$/i.test(name))continue;
  const same=rows.find(r=>r.name.toLowerCase()===name.toLowerCase());
  if(same&&i-same.index<=4)continue; // repeated title and plan line in the same item
  rows.push({index:i,name,category});
 }
 return rows;
}
export function parseMessages(m:Message):Candidate[]{
 const h=(name:string)=>m.payload?.headers?.find(x=>x.name.toLowerCase()===name)?.value||"";
 const from=h("from"),subject=h("subject"),domain=from.match(/@([a-z0-9.-]+)/i)?.[1]?.toLowerCase()||"";
 const vendor=vendors.find(v=>v[2].some(d=>domain===d||domain.endsWith("."+d)));
 const body=textOf(m.payload),all=subject+"\n"+body;
 const provider=vendor?.[0]||"";
 const targeted=["Apple","GoDaddy","Hostinger"].includes(provider);
 // Exclude failed payments, refunds, and sales/offer emails; targeted receipts may lack the word "subscription".
 if(!receipt.test(all)||/cancel(?:led|lation)|cancelad[ao]|payment failed|pago rechazado|refund|reembolso|payment declined|pago fallido|\b(?:offer|oferta|sale|descuento)\b/i.test(subject))return [];
 const invoiceSignal=/invoice|receipt|factura|recibo|comprobante|order confirmation|confirmaci[oó]n de pedido|payment received|pago recibido|payment confirmation|confirmaci[oó]n de pago/i.test(subject)||/\b(?:invoice|factura|receipt|recibo)\s*(?:#|number|no\.?|n[uú]mero|id|:)|\b(?:total\s+(?:paid|pagado|cobrado)|amount paid|payment received|pago recibido)\b/i.test(body);
 const genericInvoice=/invoice|factura|comprobante de pago|payment (?:received|confirmation)|pago recibido/i.test(subject)&&invoiceSignal;
 if(!recurring.test(all)&&!(targeted&&invoiceSignal)&&!genericInvoice)return [];
 const sender=from.split("<")[0].trim().replace(/^["']|["']$/g,"");
 const name=(provider||sender||domain).slice(0,100);if(!name||!domain)return [];
 const time=Number(m.internalDate),date=Number.isFinite(time)&&time>0&&time<=8.64e15?new Date(time).toISOString().slice(0,10):"";
 const common={provider:provider||undefined,date};
 // Extract each product independently; never apply an invoice-wide total to separate items.
 if(targeted||genericInvoice||recurring.test(all)){
  const lines=body.split(/\n+/).map(s=>s.replace(/[\u00a0\u202f]/g," ").replace(/\s+/g," ").trim()).filter(Boolean);
  const rows=itemRows(provider,body);
  const items:Candidate[]=[];
  for(let i=0;i<rows.length;i++){
   const row=rows[i],stop=Math.min(rows[i+1]?.index??lines.length,row.index+8);
   const block=lines.slice(row.index,stop);
   const cut=block.findIndex((l,j)=>j>0&&strongTotal.test(l));
   const detail=block.slice(0,cut<0?block.length:cut).filter(l=>!ignoreLine.test(l)).join("\n");
   const value=explicitAmount(detail);
   const frequency=frequencyOf(detail);
   const plan=provider==="Apple"&&row.name==="iCloud+"?detail.match(/\b\d+(?:[.,]\d+)?\s*(?:GB|TB)\b/i)?.[0]:detail.match(/\b\d+\s*(?:months|meses|years|años)\b/i)?.[0];
   let invoiceTotal=false;
   // A sole identifiable hosting product may be billed via a separate total row.
   // Label this explicitly; never spread an invoice total across multiple products.
   if(!value.amount&&rows.length===1&&provider!=="Apple"&&invoiceSignal&&lines.some(l=>strongTotal.test(l))){
    const total=explicitAmount(all);
    if(total.amount){Object.assign(value,total);invoiceTotal=true;}
   }
   const fullName=cleanName(provider==="Apple"&&/^(?:Apple\s|iCloud)/i.test(row.name)?row.name:name+" · "+row.name);
   items.push({...common,name:fullName,category:row.category==="OTHER"?(vendor?.[1]||"OTHER"):row.category,...value,frequency,plan,invoiceOnly:!frequency&&!recurring.test(detail),invoiceTotal});
  }
  if(items.length){
   const unique=new Map<string,Candidate>();for(const item of items){const k=item.name.toLowerCase();const old=unique.get(k);if(!old||!old.amount&&item.amount)unique.set(k,item);else if(old.amount&&item.amount&&old.amount===item.amount&&!old.currency&&item.currency)unique.set(k,item);else if(old.amount&&item.amount&&(old.amount!==item.amount||(old.currency&&item.currency&&old.currency!==item.currency)))unique.set(k,{...old,amount:"",currency:""});}
   return [...unique.values()];
  }
 }
 const amount=explicitAmount(all);
 if(!targeted&&!recurring.test(all)&&!amount.amount)return [];
 return [{...common,name:targeted&&provider==="Apple"?"Apple · App Store":name,category:vendor?.[1]||"OTHER",...amount,frequency:frequencyOf(all),invoiceOnly:!recurring.test(all)&&!frequencyOf(all),invoiceTotal:!recurring.test(all)&&!!amount.amount}];
}
// Compatibility helper for one-item receipts and existing parser consumers.
export function parseMessage(m:Message):Candidate|null{return parseMessages(m)[0]||null;}
export type ScanProgress={stage:"search"|"read";scanned:number;total:number;processed:number};
export type ScanResult={candidates:Candidate[];scanned:number;limited:boolean;skipped:number;total:number;processed:number;warning?:string};
type GmailErrorBody={error?:{status?:string;errors?:{reason?:string}[];details?:{reason?:string}[]}};
export function classifyGmailError(status:number,body:GmailErrorBody):string{
 const reasons=[...(body?.error?.errors||[]),...(body?.error?.details||[])].map(r=>r.reason);
 const has=(...values:string[])=>reasons.some(r=>values.includes(r||""));
 if(status===401||has("authError","invalidCredentials","UNAUTHENTICATED"))return "GMAIL_AUTH";
 if(has("dailyLimitExceeded","quotaExceeded","QUOTA_EXCEEDED"))return "GMAIL_QUOTA";
 if(status===429||has("rateLimitExceeded","userRateLimitExceeded","RATE_LIMIT_EXCEEDED"))return "GMAIL_RATE";
 if(has("accessNotConfigured","SERVICE_DISABLED","serviceDisabled"))return "GMAIL_API_DISABLED";
 if(has("insufficientPermissions","ACCESS_TOKEN_SCOPE_INSUFFICIENT","insufficientAuthenticationScopes"))return "GMAIL_SCOPE";
 if(has("domainPolicy","ORG_RESTRICTION_VIOLATION"))return "GMAIL_POLICY";
 if(status===403)return "GMAIL_403";
 if(status===404)return "GMAIL_NOT_FOUND";
 if(status===400)return "GMAIL_REQUEST";
 if(status>=500)return "GMAIL_TEMPORARY";
 return "GMAIL_ERROR";
}
function wait(ms:number,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException("Aborted","AbortError"));return}
  const cancel=()=>{clearTimeout(timer);reject(new DOMException("Aborted","AbortError"))};
  const timer=setTimeout(()=>{signal.removeEventListener("abort",cancel);resolve()},ms);
  signal.addEventListener("abort",cancel,{once:true});
 });
}
export async function scanGmail(token:string,signal:AbortSignal,onProgress?:(p:ScanProgress)=>void,limit:50|200=200):Promise<ScanResult>{
 const base="https://gmail.googleapis.com/gmail/v1/users/me";
 const checkAbort=()=>{if(signal.aborted)throw new DOMException("Aborted","AbortError")};
 async function get<T>(path:string,valid:(body:unknown)=>boolean):Promise<T>{
  for(let attempt=0;;attempt++){
   checkAbort();
   const request=new AbortController();
   const cancel=()=>request.abort();
   signal.addEventListener("abort",cancel,{once:true});
   let timedOut=false;
   const timer=setTimeout(()=>{timedOut=true;request.abort()},20000);
   let code="GMAIL_NETWORK",retryAfter=0;
   try{
    const res=await fetch(base+path,{headers:{Authorization:"Bearer "+token},signal:request.signal,cache:"no-store"});
    if(res.ok){
     try{const body:unknown=await res.json();if(valid(body))return body as T;code="GMAIL_RESPONSE"}
     catch(e){if(timedOut||request.signal.aborted||e instanceof TypeError)throw e;code="GMAIL_RESPONSE"}
    }else{
     // Never surface or log Google's raw response or mailbox contents.
     const body=await res.json().catch(()=>({})) as GmailErrorBody;
     code=classifyGmailError(res.status,body);
     const header=res.headers.get("Retry-After");
     retryAfter=header?(Number.isFinite(Number(header))?Number(header)*1000:Date.parse(header)-Date.now()):0;
    }
   }catch{
    checkAbort();
    code=timedOut?"GMAIL_TIMEOUT":"GMAIL_NETWORK";
   }finally{clearTimeout(timer);signal.removeEventListener("abort",cancel)}
   checkAbort();
   if(["GMAIL_RATE","GMAIL_TEMPORARY","GMAIL_NETWORK","GMAIL_TIMEOUT","GMAIL_RESPONSE"].includes(code)&&attempt<3&&!(retryAfter>15000)){
    await wait(Math.max(750*2**attempt+Math.random()*250,retryAfter||0),signal);
    continue;
   }
   throw new Error(code);
  }
 }
 // Dedicated provider queries reserve capacity for annual receipts and prevent newer generic
 // emails from crowding them out; all queries also search receipt terms in body text.
 const terms='{invoice receipt factura recibo comprobante subscription suscripción renewal renovación billing facturación "payment received" "pago recibido" "payment confirmation" "confirmación de pago" "order confirmation" "confirmación de pedido" payment pago cobro}';
 const queries=[
  {q:'newer_than:365d from:apple.com '+terms,max:40},
  {q:'newer_than:365d from:godaddy.com '+terms,max:40},
  {q:'newer_than:365d {from:hostinger.com from:hostinger.es from:hostinger.com.br} '+terms,max:40},
  {q:'newer_than:365d -from:apple.com -from:godaddy.com -from:hostinger.com -from:hostinger.es -from:hostinger.com.br {subject:invoice subject:receipt subject:subscription subject:renewal subject:factura subject:recibo subject:suscripción subject:renovación subject:cobro subject:payment subject:pago "amount paid" "total pagado" "payment received" "pago recibido" "billing period" "período de facturación"}',max:80},
 ];
 type MessageList={messages?:{id:string}[];nextPageToken?:string};
 const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
 const validList=(v:unknown)=>object(v)&&(v.messages===undefined||(Array.isArray(v.messages)&&v.messages.every(m=>object(m)&&typeof m.id==="string"&&m.id.length>0)))&&(v.nextPageToken===undefined||typeof v.nextPageToken==="string")&&!("error" in v);
 const validMessage=(v:unknown)=>object(v)&&object(v.payload);
 const recoverable=(code:string)=>["GMAIL_NETWORK","GMAIL_TIMEOUT","GMAIL_RESPONSE","GMAIL_TEMPORARY"].includes(code);
 const errorCode=(e:unknown)=>e instanceof Error&&e.message.startsWith("GMAIL_")?e.message:"GMAIL_ERROR";
 const lists:MessageList[]=[],candidates:Candidate[]=[];
 let searchWarning:string|undefined,warning:string|undefined,scanned=0,skipped=0,processed=0,failedSearches=0;
 onProgress?.({stage:"search",scanned:0,total:0,processed:0});
 for(const {q,max} of queries){
  try{
   lists.push(await get<MessageList>("/messages?"+new URLSearchParams({q,maxResults:String(limit===50?max/4:max),fields:"messages(id),nextPageToken"}),validList));
   failedSearches=0;
  }catch(e){
   checkAbort();const code=errorCode(e);searchWarning=code;
   if(!recoverable(code))throw new Error(code);
   if(++failedSearches>=2)break;
  }
 }
 const ids=[...new Set(lists.flatMap(l=>(l.messages||[]).map(m=>m.id)))].slice(0,limit);
 if(searchWarning&&!ids.length)throw new Error(searchWarning);
 onProgress?.({stage:"read",scanned:0,total:ids.length,processed:0});
 let consecutiveFailures=0,serial=false;
 for(let i=0;i<ids.length;){
  const size=serial?1:2;
  const batch=await Promise.allSettled(ids.slice(i,i+size).map(id=>get<Message>("/messages/"+encodeURIComponent(id)+"?format=full&fields=internalDate%2Cpayload",validMessage)));
  let halt=false;
  for(const r of batch){
   checkAbort();processed++;
   if(r.status==="fulfilled"){
    try{candidates.push(...parseMessages(r.value));scanned++;consecutiveFailures=0}
    catch{skipped++;warning=warning||"GMAIL_PARSE";consecutiveFailures=0}
   }else{
    skipped++;const code=errorCode(r.reason);
    if(code==="GMAIL_NOT_FOUND"){consecutiveFailures=0;continue}
    if(!recoverable(code)){warning=code;halt=true;continue}
    warning=warning||code;serial=true;
    if(++consecutiveFailures>=3){warning=code;halt=true}
   }
  }
  i+=size;
  onProgress?.({stage:"read",scanned,total:ids.length,processed});
  if(halt)break;
  if(i<ids.length)await wait(150,signal);
 }
 if(warning&&!scanned)throw new Error(warning);
 warning=warning||searchWarning;
 const unique=new Map<string,Candidate>();
 for(const c of candidates.sort((a,b)=>b.date.localeCompare(a.date))){const k=c.name.toLowerCase()+"|"+c.currency;if(!unique.has(k)||(!unique.get(k)!.amount&&c.amount))unique.set(k,c);}
 const matches=[...unique.values()];
 return {candidates:matches.filter(c=>c.amount||c.currency||!matches.some(x=>x.name.toLowerCase()===c.name.toLowerCase()&&!!x.amount)),scanned,limited:lists.some(l=>!!l.nextPageToken),skipped,total:ids.length,processed,warning};
}
