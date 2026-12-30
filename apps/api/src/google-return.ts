import {timingSafeEqual} from "node:crypto";

export const GOOGLE_WEB_ORIGIN="https://recurivo.vercel.app";
export const GOOGLE_HANDOFF_COOKIE="__Secure-recurivo_google";
export const GOOGLE_HANDOFF_AUDIENCE="recurivo-google-handoff";
export const GOOGLE_HANDOFF_OPTIONS={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/api/auth/google/complete"};
export function readCookie(header:string|undefined,name:string):string|undefined{
 const matches=(header||"").split(";").map(part=>part.trim()).filter(part=>part.startsWith(name+"="));
 if(matches.length!==1)return;
 try{return decodeURIComponent(matches[0].slice(name.length+1))}catch{return}
}
export function validGoogleCsrf(header:string|undefined,body:unknown):boolean{
 const cookie=readCookie(header,"g_csrf_token");
 if(typeof body!=="string"||!cookie||!body||body.length>512||cookie.length>512)return false;
 const a=Buffer.from(cookie),b=Buffer.from(body);
 return a.length===b.length&&timingSafeEqual(a,b);
}
