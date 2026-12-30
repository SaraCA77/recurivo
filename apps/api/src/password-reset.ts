import {randomBytes,createHash} from "node:crypto";
import {z} from "zod";
export const RESET_MINUTES=20;
export const RESET_COOLDOWN_MS=120_000;
const email=z.string().trim().email().max(254).transform(v=>v.toLowerCase());
export const forgotSchema=z.object({email,lang:z.enum(["es","en"]).default("es")}).strict();
export function normalizeCode(code:string){return code.replace(/[\s-]/g,"").toUpperCase()}
export const resetSchema=z.object({email,code:z.string().max(64).transform(normalizeCode).pipe(z.string().regex(/^[A-F0-9]{16}$/)),password:z.string().min(12).max(128)}).strict();
export function newResetCode(){return randomBytes(8).toString("hex").toUpperCase()}
export function resetDigest(email:string,code:string){return createHash("sha256").update("recurivo-reset-v1\0"+email+"\0"+normalizeCode(code)).digest("hex")}
export function groupedCode(code:string){return code.match(/.{4}/g)?.join("-")||code}
