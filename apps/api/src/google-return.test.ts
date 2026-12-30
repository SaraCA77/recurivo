import {test} from "node:test";
import assert from "node:assert/strict";
import {readCookie,validGoogleCsrf,GOOGLE_HANDOFF_OPTIONS,GOOGLE_HANDOFF_AUDIENCE} from "./google-return";
test("Google callback requires equal nonempty CSRF cookie and body",()=>{
 assert.equal(validGoogleCsrf("x=1; g_csrf_token=abc","abc"),true);
 for(const invalid of [undefined,"g_csrf_token=wrong","g_csrf_token=abc; g_csrf_token=abc","g_csrf_token=%","g_csrf_token="])assert.equal(validGoogleCsrf(invalid,"abc"),false);
 assert.equal(validGoogleCsrf("g_csrf_token=abc",["abc"]),false);
});
test("handoff cookie is secure, HttpOnly and narrowly scoped",()=>{
 assert.equal(readCookie("test=123; token=a%20b","token"),"a b");
 assert.equal(GOOGLE_HANDOFF_OPTIONS.httpOnly,true);
 assert.equal(GOOGLE_HANDOFF_OPTIONS.secure,true);
 assert.equal(GOOGLE_HANDOFF_OPTIONS.path,"/api/auth/google/complete");
 assert.notEqual(GOOGLE_HANDOFF_AUDIENCE,"recurivo-web");
});
