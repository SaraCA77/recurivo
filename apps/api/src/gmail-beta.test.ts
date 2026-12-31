import test from "node:test";
import assert from "node:assert/strict";
import {GMAIL_BETA_RECIPIENT,gmailBetaSchema,GmailBetaRateLimit,betaStatus,canManageGmailBeta,DAY,gmailBetaApprovalSchema} from "./gmail-beta";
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

test("persistent status has an exact rolling 24 hour window and approved state",()=>{
 const sent=new Date("2026-12-31T17:30:00Z");
 const row={email:"test@example.com",lastSentAt:sent,sendingAt:null,approvedAt:null};
 assert.equal(betaStatus(null,false).state,"not_requested");
 const pending=betaStatus(row,false,sent.getTime()+1);
 assert.equal(pending.state,"pending");
 assert.equal(pending.nextAllowedAt?.toISOString(),"2027-01-01T17:30:00.000Z");
 assert.equal(betaStatus({...row,approvedAt:sent},false).state,"approved");
 assert.equal(betaStatus({...row,lastSentAt:null,sendingAt:sent},false,sent.getTime()+DAY-1).sending,true);
 assert.equal(betaStatus({...row,lastSentAt:null,sendingAt:sent},false,sent.getTime()+DAY).sending,false);
});
test("only the verified Google admin account may approve, not a local same-email account",()=>{
 assert.equal(canManageGmailBeta({email:GMAIL_BETA_RECIPIENT,googleSub:null}),false);
 assert.equal(canManageGmailBeta({email:"other@gmail.com",googleSub:"123"}),false);
 assert.equal(canManageGmailBeta({email:GMAIL_BETA_RECIPIENT,googleSub:"123"}),true);
 assert.equal(gmailBetaApprovalSchema.safeParse({accountEmail:"test@gmail.com",email:"test@gmail.com"}).success,true);
 assert.equal(gmailBetaApprovalSchema.safeParse({accountEmail:"test@gmail.com",email:"test@gmail.com",approved:true}).success,false);
});
