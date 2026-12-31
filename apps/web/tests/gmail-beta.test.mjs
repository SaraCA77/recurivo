import test from "node:test";
import assert from "node:assert/strict";
import {gmailBetaRequest,GMAIL_BETA_CONTACT} from "../src/gmailBeta.ts";
test("Beta requests use the fixed public contact and editable Google account in Spanish and English",()=>{
 for(const lang of ["es","en"]){
  const url=new URL(gmailBetaRequest("beta+test@example.com",lang));
  assert.equal(url.protocol,"mailto:");
  assert.equal(url.pathname,GMAIL_BETA_CONTACT);
  assert.match(url.searchParams.get("subject"),/Recurivo/);
  assert.match(url.searchParams.get("body"),/beta\+test@example\.com/);
  assert.deepEqual([...url.searchParams.keys()],["subject","body"]);
 }
});
