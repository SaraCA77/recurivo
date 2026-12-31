import {z} from "zod";
export const GMAIL_BETA_RECIPIENT="saritacamachoa77@gmail.com";
export const gmailBetaSchema=z.object({email:z.string().trim().toLowerCase().email().max(254)}).strict();
const DAY=24*60*60*1000;
// Bounded process-local guard for the private beta. No requested email is stored.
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
