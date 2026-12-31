import test from "node:test";
import assert from "node:assert/strict";
import {GMAIL_BETA_RECIPIENT,gmailBetaSchema,GmailBetaRateLimit} from "./gmail-beta";
import {gmailBetaMessage} from "./mail";
test("Gmail beta accepts only a valid email, not a chosen recipient",()=>{
 assert.deepEqual(gmailBetaSchema.parse({email:"  Example@GMAIL.COM  "}),{email:"example@gmail.com"});
 assert.equal(gmailBetaSchema.safeParse({email:"wrong"}).success,false);
 assert.equal(gmailBetaSchema.safeParse({email:"test@gmail.com",to:"other@example.com"}).success,false);
 assert.equal(GMAIL_BETA_RECIPIENT,"saritacamachoa77@gmail.com");
});
test("Gmail beta message identifies the requested account and escapes HTML",()=>{
 const m=gmailBetaMessage("<test>@example.com");
 assert.match(m.htmlContent,/&lt;test&gt;@example\.com/);
 assert.deepEqual(m.tags,["gmail-beta-request"]);
});
test("Gmail beta rate limits individual accounts plus total attempts",()=>{
 const r=new GmailBetaRateLimit(2);
 assert.equal(r.reserve("a",0),true);assert.equal(r.reserve("a",1),false);
 r.release("a");assert.equal(r.reserve("b",2),true);assert.equal(r.reserve("c",3),false);
 assert.equal(r.reserve("a",86400001),true);
});
