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
