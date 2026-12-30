import {test} from "node:test";
import assert from "node:assert/strict";
import {newResetCode,resetDigest,groupedCode,resetSchema,forgotSchema} from "./password-reset";
import {welcomeMessage,resetMessage,escapeHtml,sendMail} from "./mail";
test("recovery codes are random, normalized and hashed by email",()=>{
 const code=newResetCode();assert.match(code,/^[A-F0-9]{16}$/);assert.notEqual(code,newResetCode());
 assert.equal(resetDigest("test@example.com",code),resetDigest("test@example.com",groupedCode(code).toLowerCase()));
 assert.notEqual(resetDigest("another@example.com",code),resetDigest("test@example.com",code));
 assert.equal(resetDigest("test@example.com",code).length,64);
});
test("recovery validates address, code and password",()=>{
 assert.equal(forgotSchema.parse({email:" TEST@example.com "}).email,"test@example.com");
 assert.equal(resetSchema.safeParse({email:"test@example.com",code:"ABCD-1234-abcd-5678",password:"strong-password-here"}).success,true);
 assert.equal(resetSchema.safeParse({email:"test@example.com",code:"1234",password:"strong-password-here"}).success,false);
 assert.equal(resetSchema.safeParse({email:"test@example.com",code:"ABCD-1234-abcd-5678",password:"short"}).success,false);
});
test("welcome templates use approved palette, localized beta wording and escaped names",()=>{
 for(const lang of ["es","en"] as const){const m=welcomeMessage('<img src=x onerror="alert(1)">',lang);assert.match(m.htmlContent,/#210B3E/);assert.match(m.htmlContent,/recurivo-email-mark.png/);assert.match(m.subject,/beta/i);assert.doesNotMatch(m.htmlContent,/<img src=x/);assert.match(m.htmlContent,/&lt;img/);}
 assert.equal(escapeHtml("a&b<c"),"a&amp;b&lt;c");
});
test("recovery email does not embed the secret in any URL",()=>{
 const code="ABCDEF0123456789";for(const lang of ["es","en"] as const){const m=resetMessage(code,lang);assert.match(m.htmlContent,/ABCD-EF01-2345-6789/);assert.match(m.htmlContent,/#recover/);assert.match(m.htmlContent,/20/);for(const href of m.htmlContent.matchAll(/href="([^"]+)"/g))assert.doesNotMatch(href[1],/ABCD|EF01|2345|6789/)}
});
test("unconfigured provider safely skips sending",async()=>{
 const prior=process.env.BREVO_API_KEY;delete process.env.BREVO_API_KEY;
 try{assert.equal(await sendMail("test@example.com",welcomeMessage("Test","en")),false)}finally{if(prior!==undefined)process.env.BREVO_API_KEY=prior}
});

test("both localized email types include author credit and verified social links in HTML and plain text",()=>{
 for(const lang of ["es","en"] as const){for(const message of [welcomeMessage("Test",lang),resetMessage("ABCDEF0123456789",lang)]){
  for(const content of [message.htmlContent,message.textContent]){assert.match(content,/By Sara Camacho/);assert.ok(content.includes("https://github.com/SaraCA77"));assert.ok(content.includes("https://www.linkedin.com/in/sara-camacho-albarracin-b267b915a/"));}
 }}
});
