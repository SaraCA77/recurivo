import test from "node:test";
import assert from "node:assert/strict";
import {parseImageText,fullRenewalDate,findImageDuplicates} from "../src/imageImport.ts";
test("Apple-style multi-column OCR, preserves wrapped titles and distinct totals",()=>{
 const c=parseImageText("Suscripciones\nActivas\nExample Reader\nPremium for 1 Year\n$ 19.900\nSe renueva el 23 de junio d...\nExample Remote: VNC\nEscritorio\nSuscripción mensual\n$ 29.900\nSe renueva el 21 de enero d...\niCloud+\n2 TB\n$ 44.900\nSe renueva el 11 de enero d...");
 assert.deepEqual(c.map(x=>[x.name,x.amount,x.currency,x.frequency,x.nextCharge]),[["Example Reader","19900","","YEARLY",""],["Example Remote: VNC Escritorio","29900","","MONTHLY",""],["iCloud+","44900","","",""]]);
});
test("explicit currency and full date remain available",()=>{const [c]=parseImageText("Subscriptions\nActive\nExample Music\nMonthly plan\nUSD 9.99\nRenews January 7, 2027");assert.equal(c.amount,"9.99");assert.equal(c.currency,"USD");assert.equal(c.nextCharge,"2027-01-07");assert.equal(c.frequency,"MONTHLY");});
test("truncated or impossible renewal does not fabricate date",()=>{assert.equal(fullRenewalDate("Se renueva el 23 de junio d..."),"");assert.equal(fullRenewalDate("Renews February 30, 2027"),"");assert.equal(fullRenewalDate("Se renueva el 3 de enero de 2027"),"2027-01-03");});
test("invoice single labeled item requires recurrence confirmation",()=>{const [c]=parseImageText("Factura\nProducto: Example Hosting\nSubtotal USD 10\nTax USD 2\nTotal USD 12");assert.equal(c.name,"Example Hosting");assert.equal(c.amount,"12");assert.equal(c.invoiceOnly,true);});
test("do not split total of multi-item invoice",()=>{assert.deepEqual(parseImageText("Factura\nProducto: Item A\nProducto: Item B\nTotal USD 20"),[]);});
test("ignore inactive subscriptions and arbitrary images",()=>{assert.deepEqual(parseImageText("Suscripciones\nInactivas\nExample Music\nMonthly\nUSD 9\nRenews January 7, 2027"),[]);assert.deepEqual(parseImageText("A photo of a desk\n$ 10"),[]);});
test("possible aliases match earlier Gmail entries without selecting automatically",()=>{const [c]=parseImageText("Subscriptions\nActive\nTP-Link Tapo\nTapo Care\nUSD 9.99\nRenews January 7, 2027");assert.equal(findImageDuplicates(c,[{name:"Apple · Tapo Care Premium"},{name:"Netflix"}]).length,1);});
test("Google Play period on price line",()=>{const [c]=parseImageText("Google Play\nSubscriptions\nActive\nExample Video\nUSD 12.99/month\nNext payment January 7, 2027");assert.equal(c.frequency,"MONTHLY");assert.equal(c.amount,"12.99");});
