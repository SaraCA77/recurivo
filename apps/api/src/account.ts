import {z} from "zod";
export const passwordChangeSchema=z.object({currentPassword:z.string().min(12).max(128),newPassword:z.string().min(12).max(128)}).strict().refine(v=>v.currentPassword!==v.newPassword,"New password must be different");
export const deleteAccountSchema=z.discriminatedUnion("method",[
 z.object({method:z.literal("password"),confirm:z.literal("DELETE"),password:z.string().min(12).max(128)}).strict(),
 z.object({method:z.literal("google"),confirm:z.literal("DELETE"),credential:z.string().min(20).max(10000),challenge:z.string().min(20).max(4000)}).strict()
]);
export const publicUser=(u:{id:string;name:string;email:string;legalVersion:string|null;createdAt:Date;passwordHash:string|null;googleSub:string|null})=>({id:u.id,name:u.name,email:u.email,legalVersion:u.legalVersion,createdAt:u.createdAt,hasPassword:!!u.passwordHash,hasGoogle:!!u.googleSub});
export function validSessionVersion(claim:unknown,version:number){return (claim===undefined?0:claim)===version;}
export function validGoogleDeletionIdentity(p:{sub?:string;nonce?:string;email_verified?:boolean}|undefined,sub:string|null,nonce:unknown){return !!sub&&p?.sub===sub&&p.email_verified===true&&typeof nonce==="string"&&p.nonce===nonce;}
