import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive=promisify(scrypt);
export async function hashPassword(password:string){const salt=randomBytes(16).toString("hex");const key=await derive(password,salt,64) as Buffer;return salt+":"+key.toString("hex");}
export async function verifyPassword(password:string,hash:string){const [salt,hex]=hash.split(":");if(!salt||!hex||!/^[0-9a-f]{128}$/.test(hex))return false;const expected=Buffer.from(hex,"hex");const actual=await derive(password,salt,64) as Buffer;return timingSafeEqual(expected,actual);}
export function requiredSecret(value:string|undefined){if(!value||value.length<32||value.startsWith("replace-"))throw new Error("JWT_SECRET must be a unique secret of at least 32 characters");return value;}
