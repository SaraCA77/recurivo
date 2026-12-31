import {test} from "node:test";
import assert from "node:assert/strict";
import {explicitAmount,parseMessage} from "../src/gmail.ts";
const cases = [
 ["Total COP 19.900","19900","COP"],
 ["Total: $ 29.900,00 COP","29900","COP"],
 ["Total US$ 19.99","19.99","USD"],
 ["Total USD $19.99","19.99","USD"],
 ["Importe total 15,99 €","15.99","EUR"],
 ["Total: £ 14.50","14.5","GBP"],
 ["Total MX$ 99","99","MXN"],
 ["Total S/ 12.99","12.99","PEN"],
 ["Total R$ 29,90","29.9","BRL"],
 ["Payment total $20","20",""],
 ["Renovación mensual $29.900","29900",""],
 ["Subtotal USD 10.00\nTax USD 1.90\nTotal USD 11.90","11.9","USD"],
 ["Currency: COP\nTotal: 27.900","27900","COP"],
 ["Moneda COP\nTotal 27000","27000","COP"],
 ["Total: $19.99\nTotal: $25.00","",""],
 ["Total COP $ 29 900","29900","COP"],
 ["Total 19,99 USD","19.99","USD"],
 ["Monto pagado: 1.234,50","1234.5",""],
 ["Tax USD 5.00","",""],
 ["Total 10%","",""],
 ["Invoice 2026-12-29","",""],
 ["Currency: COP\nTotal 2026-12-29","","COP"],
 ["Total C$ 10.00","10",""],
 ["Total: USD 0.00","0","USD"],
];
for(const [text,amount,currency] of cases)test(text,()=>assert.deepEqual(explicitAmount(text),{amount,currency}));
const part=(mimeType,s)=>({mimeType,body:{data:Buffer.from(s).toString("base64url")}});
const message=(subject,payload)=>({internalDate:"1766400000000",payload:{...payload,headers:[{name:"From",value:"Spotify <billing@spotify.com>"},{name:"Subject",value:subject}]}});
test("HTML alternative includes total omitted from plain text",()=>{
 const c=parseMessage(message("Subscription receipt",{mimeType:"multipart/alternative",parts:[part("text/plain","Monthly payment receipt"),part("text/html","<table><tr><td>Total pagado</td><td>&#36;&nbsp;29.900 COP</td></tr></table>")]}));
 assert.equal(c.amount,"29900");assert.equal(c.currency,"COP");assert.equal(c.frequency,"MONTHLY");
});
test("Do not parse cancellation or generic purchase",()=>{
 assert.equal(parseMessage(message("Subscription cancelled",part("text/plain","Monthly payment USD 20"))),null);
 assert.equal(parseMessage(message("Purchase receipt",part("text/plain","Total USD 20"))),null);
});
test("Semiannual isn't annual",()=>assert.equal(parseMessage(message("Subscription receipt",part("text/plain","Semiannual payment USD 20"))).frequency,"SEMIANNUAL"));

import {parseMessages,scanGmail} from "../src/gmail.ts";
const invoice=(from,subject,body,mimeType="text/plain")=>({...message(subject,part(mimeType,body)),payload:{...part(mimeType,body),headers:[{name:"From",value:from},{name:"Subject",value:subject}]}});
test("Apple invoice splits iCloud+ and Music, not the shared total",()=>{
 const items=parseMessages(invoice("Apple <no_reply@email.apple.com>","Tu recibo de Apple","iCloud+\niCloud+ con 50 GB (mensual)\nCOP $3.900\nApple Music\nSuscripción mensual\nCOP $16.900\nTotal\nCOP $20.800"));
 assert.deepEqual(items.map(c=>[c.name,c.amount,c.currency,c.frequency]),[["iCloud+","3900","COP","MONTHLY"],["Apple Music","16900","COP","MONTHLY"]]);
 assert.equal(items[0].plan,"50 GB");
});
test("Apple third-party subscription name",()=>{
 const [c]=parseMessages(invoice("Apple <no_reply@email.apple.com>","Tu factura de Apple","App Store\nFantastical\nSuscripción anual\nUSD 29.99\nTotal USD 29.99"));
 assert.equal(c.name,"Apple · Fantastical");assert.equal(c.amount,"29.99");assert.equal(c.frequency,"YEARLY");
});
test("Apple receipt without recurring evidence remains a candidate for review",()=>{
 const [c]=parseMessages(invoice("Apple <no_reply@email.apple.com>","Tu factura de Apple","App Store\nTotal USD 12.00"));
 assert.equal(c.name,"Apple · App Store");assert.equal(c.invoiceOnly,true);assert.equal(c.amount,"12");
});
test("Apple shared total never assigned to items with no line price",()=>{
 const items=parseMessages(invoice("Apple <no_reply@email.apple.com>","Your receipt from Apple","Apple Music\nMonthly\niCloud+\nMonthly\nTotal USD 20"));
 assert.equal(items.length,2);assert.ok(items.every(c=>!c.amount));
});
test("GoDaddy renewal captures item, domain, amount and annual period",()=>{
 const [c]=parseMessages(invoice("GoDaddy <receipts@godaddy.com>","Su recibo de GoDaddy","Número de pedido 12345\nRenovación de dominio\nexample.com\n1 año\n$ 89.900 COP\nTotal $ 89.900 COP"));
 assert.equal(c.name,"GoDaddy · Renovación de dominio · example.com");assert.equal(c.amount,"89900");assert.equal(c.currency,"COP");assert.equal(c.frequency,"YEARLY");
});
test("Hostinger invoice identifies hosting plan even without recurring keyword",()=>{
 const [c]=parseMessages(invoice("Hostinger <billing@hostinger.com>","Factura de Hostinger","Factura: 1234\nProducto: Premium Web Hosting\n12 meses\nUSD 35.88\nTotal USD 35.88"));
 assert.equal(c.name,"Hostinger · Premium Web Hosting");assert.equal(c.amount,"35.88");assert.equal(c.frequency,"YEARLY");
});
test("Hostinger item rows have independent prices",()=>{
 const items=parseMessages(invoice("Hostinger <billing@hostinger.com>","Invoice","<table><tr><td>Product: Business Web Hosting</td><td>USD 79.99</td></tr><tr><td>Domain renewal example.com</td><td>USD 15.99</td></tr><tr><td>Total</td><td>USD 95.98</td></tr></table>","text/html"));
 assert.deepEqual(items.map(c=>[c.name,c.amount]),[["Hostinger · Business Web Hosting","79.99"],["Hostinger · Domain renewal example.com","15.99"]]);
});
test("Other provider invoice with labeled item requires recurrence confirmation",()=>{
 const [c]=parseMessages(invoice("Example <billing@billing.example.com>","Your invoice","Product: Pro editor\nTotal paid USD 25"));
 assert.equal(c.name,"Example · Pro editor");assert.equal(c.amount,"25");assert.equal(c.invoiceOnly,true);assert.equal(c.invoiceTotal,true);
});
test("Provider promotion does not pass as invoice",()=>{
 assert.deepEqual(parseMessages(invoice("Hostinger <offers@hostinger.com>","Hosting offer","Save on hosting USD 10. Unsubscribe from subscription billing updates")),[]);
});
test("Scan reserves vendor search capacity, searches 365 days and deduplicates message IDs",async()=>{
 const prev=globalThis.fetch;const calls=[];
 globalThis.fetch=async(url)=>{
  const u=new URL(url);calls.push(u);
  if(u.pathname.endsWith("/messages"))return new Response(JSON.stringify({messages:[{id:"same"}]}));
  return new Response(JSON.stringify(invoice("Apple <no_reply@email.apple.com>","Your receipt from Apple","iCloud+\nMonthly\nUSD 3.99")));
 };
 try{
  const result=await scanGmail("test",new AbortController().signal);
  const lists=calls.filter(x=>x.pathname.endsWith("/messages"));
  assert.equal(lists.length,4);assert.ok(lists.every(l=>l.searchParams.get("q").includes("newer_than:365d")));
  assert.equal(lists.reduce((n,l)=>n+Number(l.searchParams.get("maxResults")),0),200);
  assert.equal(result.scanned,1);assert.equal(result.candidates[0].name,"iCloud+");
 }finally{globalThis.fetch=prev;}
});

import {classifyGmailError} from "../src/gmail.ts";
test("403 reason distinguishes throttling, quota, scope, and disabled API",()=>{
 const err=reason=>({error:{errors:[{reason}]}});
 assert.equal(classifyGmailError(403,err("userRateLimitExceeded")),"GMAIL_RATE");
 assert.equal(classifyGmailError(403,err("dailyLimitExceeded")),"GMAIL_QUOTA");
 assert.equal(classifyGmailError(403,err("insufficientPermissions")),"GMAIL_SCOPE");
 assert.equal(classifyGmailError(403,{error:{details:[{reason:"SERVICE_DISABLED"}]}}),"GMAIL_API_DISABLED");
 assert.equal(classifyGmailError(403,err("domainPolicy")),"GMAIL_POLICY");
 assert.equal(classifyGmailError(403,err("forbidden")),"GMAIL_403");
 assert.equal(classifyGmailError(401,{}),"GMAIL_AUTH");
 assert.equal(classifyGmailError(429,{}),"GMAIL_RATE");
});
test("Retry a temporary 403 rate limit then finish scan",async()=>{
 const prev=globalThis.fetch;let count=0;
 globalThis.fetch=async()=>++count===1?new Response(JSON.stringify({error:{errors:[{reason:"rateLimitExceeded"}]}}),{status:403}):new Response(JSON.stringify({messages:[]}));
 try{const result=await scanGmail("test",new AbortController().signal);assert.equal(count,5);assert.equal(result.scanned,0)}
 finally{globalThis.fetch=prev}
});
test("Permission failure halts search without retry",async()=>{
 const prev=globalThis.fetch;let count=0;
 globalThis.fetch=async()=>{count++;return new Response(JSON.stringify({error:{errors:[{reason:"insufficientPermissions"}]}}),{status:403})};
 try{await assert.rejects(scanGmail("test",new AbortController().signal),/GMAIL_SCOPE/);assert.equal(count,1)}
 finally{globalThis.fetch=prev}
});
test("Keep successfully scanned invoice after a later quota error",async()=>{
 const prev=globalThis.fetch;
 globalThis.fetch=async(url)=>{
  const u=new URL(url);
  if(u.pathname.endsWith("/messages"))return new Response(JSON.stringify({messages:[{id:"first"},{id:"second"},{id:"third"}]}));
  if(u.pathname.endsWith("/first"))return new Response(JSON.stringify(invoice("Apple <no_reply@email.apple.com>","Your receipt from Apple","iCloud+\nMonthly\nUSD 3.99")));
  if(u.pathname.endsWith("/third"))throw new Error("unexpected third request");
  return new Response(JSON.stringify({error:{errors:[{reason:"dailyLimitExceeded"}]}}),{status:403});
 };
 try{const result=await scanGmail("test",new AbortController().signal);assert.equal(result.scanned,1);assert.equal(result.warning,"GMAIL_QUOTA");assert.equal(result.candidates[0].name,"iCloud+")}
 finally{globalThis.fetch=prev}
});
test("Quick scan has a 50-message budget with provider searches",async()=>{
 const prev=globalThis.fetch;const calls=[];
 globalThis.fetch=async(url)=>{calls.push(new URL(url));return new Response(JSON.stringify({messages:[]}))};
 try{await scanGmail("test",new AbortController().signal,undefined,50);assert.equal(calls.reduce((n,u)=>n+Number(u.searchParams.get("maxResults")),0),50)}
 finally{globalThis.fetch=prev}
});

test("Retry a browser network failure before continuing search",async()=>{
 const prev=globalThis.fetch;let count=0;
 globalThis.fetch=async()=>{if(++count===1)throw new TypeError("Load failed");return new Response(JSON.stringify({messages:[]}))};
 try{const result=await scanGmail("test",new AbortController().signal);assert.equal(count,5);assert.equal(result.scanned,0)}
 finally{globalThis.fetch=prev}
});
test("A failed message download preserves an earlier invoice and exposes sanitized network code",async()=>{
 const prev=globalThis.fetch;let attempts=0;
 globalThis.fetch=async(url)=>{
  const u=new URL(url);
  if(u.pathname.endsWith("/messages"))return new Response(JSON.stringify({messages:[{id:"first"},{id:"second"}]}));
  if(u.pathname.endsWith("/first"))return new Response(JSON.stringify(invoice("Apple <no_reply@email.apple.com>","Your receipt from Apple","iCloud+\nMonthly\nUSD 3.99")));
  attempts++;throw new TypeError("Load failed");
 };
 try{const result=await scanGmail("test",new AbortController().signal);assert.equal(attempts,4);assert.equal(result.scanned,1);assert.equal(result.warning,"GMAIL_NETWORK");assert.equal(result.candidates[0].name,"iCloud+")}
 finally{globalThis.fetch=prev}
});
test("Cancellation does not retry a network failure",async()=>{
 const prev=globalThis.fetch;const controller=new AbortController();let count=0;
 globalThis.fetch=async()=>{count++;controller.abort();throw new TypeError("Load failed")};
 try{await assert.rejects(scanGmail("test",controller.signal),{name:"AbortError"});assert.equal(count,1)}
 finally{globalThis.fetch=prev}
});
test("Incomplete response does not prevent later valid invoices from being imported",async()=>{
 const prev=globalThis.fetch;let attempts=0;const progress=[];
 globalThis.fetch=async(url)=>{
  const u=new URL(url);
  if(u.pathname.endsWith("/messages"))return new Response(JSON.stringify({messages:[{id:"bad"},{id:"first"},{id:"last"}]}));
  if(u.pathname.endsWith("/bad")){attempts++;return attempts%2?new Response("{"):new Response("null")}
  return new Response(JSON.stringify(invoice("Apple <no_reply@email.apple.com>","Your receipt from Apple",u.pathname.endsWith("/last")?"Apple Music\nMonthly\nUSD 9.99":"iCloud+\nMonthly\nUSD 3.99")));
 };
 try{
  const result=await scanGmail("test",new AbortController().signal,p=>progress.push(p),50);
  assert.equal(attempts,4);assert.equal(result.scanned,2);assert.equal(result.skipped,1);assert.equal(result.processed,3);assert.equal(result.total,3);
  assert.equal(result.warning,"GMAIL_RESPONSE");assert.equal(result.candidates.length,2);assert.equal(progress.at(-1).processed,3);
 }finally{globalThis.fetch=prev}
});
