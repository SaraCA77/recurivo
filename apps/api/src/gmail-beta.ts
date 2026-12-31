import {z} from "zod";
export const GMAIL_BETA_RECIPIENT="saritacamachoa77@gmail.com";
export const gmailBetaSchema=z.object({email:z.string().trim().toLowerCase().email().max(254)}).strict();
export const DAY=24*60*60*1000;
export const gmailBetaApprovalSchema=z.union([
 z.object({userId:z.string().uuid(),email:gmailBetaSchema.shape.email}).strict(),
 z.object({accountEmail:gmailBetaSchema.shape.email,email:gmailBetaSchema.shape.email}).strict()
]);
export function canManageGmailBeta(user:{email:string;googleSub:string|null}|null){
 return !!user?.googleSub && user.email.toLowerCase()===GMAIL_BETA_RECIPIENT;
}
export function betaStatus(row:{email:string;lastSentAt:Date|null;sendingAt:Date|null;approvedAt:Date|null}|null,canManage:boolean,now=Date.now()){
 const nextAllowedAt=row?.lastSentAt?new Date(row.lastSentAt.getTime()+DAY):null;
 const sending=!!row?.sendingAt && row.sendingAt.getTime()+DAY>now;
 return {state:row?.approvedAt?"approved":row?.lastSentAt?"pending":sending?"sending":"not_requested",email:row?.email??null,lastSentAt:row?.lastSentAt??null,nextAllowedAt,sending,canManage};
}
// Additional process-local abuse guard; the database enforces the durable cooldown.
export class GmailBetaRateLimit{
 private users=new Map<string,number>();
 private attempts:number[]=[];
 constructor(private readonly maxAttempts=30){}
 reserve(userId:string,now=Date.now()):boolean{
  this.attempts=this.attempts.filter(t=>t>now-DAY);
  for(const [id,t] of this.users)if(t<=now-DAY)this.users.delete(id);
  if(this.users.has(userId)||this.attempts.length>=this.maxAttempts)return false;
  this.users.set(userId,now);this.attempts.push(now);return true;
 }
 release(userId:string){this.users.delete(userId);}
}
