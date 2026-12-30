import { z } from "zod";
export const currency = z.enum(["COP","USD","EUR","MXN","GBP","CAD","BRL","PEN","CLP"]);
export const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => { const d=new Date(v+"T00:00:00Z"); return Number.isFinite(d.valueOf()) && d.toISOString().slice(0,10)===v; }, "Invalid date");
const amount = z.union([z.string(),z.number()]).transform(v=>String(v)).pipe(z.string().regex(/^\d{1,12}(\.\d{1,2})?$/).refine(v=>Number(v)>=0));
export const methodSchema = z.object({label:z.string().trim().min(1).max(80),kind:z.enum(["CREDIT","DEBIT","PAYPAL","PSE","WALLET","OTHER"]),last4:z.union([z.string().regex(/^\d{4}$/),z.literal(""),z.null()]).optional()}).strict();
export const subscriptionSchema=z.object({
 name:z.string().trim().min(1).max(100),category:z.string().trim().min(1).max(50),plan:z.string().trim().max(100).optional().nullable(),
 amount,currency,shareMode:z.enum(["PERSONAL","OWNER","MEMBER"]).default("PERSONAL"),shareCount:z.number().int().min(1).max(100).default(1),shareAmount:amount.nullable().default(null),shareWith:z.string().trim().max(80).nullable().default(null),frequency:z.enum(["WEEKLY","MONTHLY","QUARTERLY","SEMIANNUAL","YEARLY"]),status:z.enum(["ACTIVE","TRIAL","PAUSED","CANCELLED"]),
 nextCharge:dateOnly,autoRenew:z.boolean(),notify:z.boolean(),paymentMethodId:z.string().uuid().nullable().optional(),
 manageUrl:z.union([z.literal(""),z.string().url().refine(v=>/^https?:\/\//i.test(v))]).nullable().optional()
}).strict().refine(v=>!(["COP","CLP"].includes(v.currency)&&Number(v.amount)%1!==0),"Currency requires whole units").refine(v=>v.shareMode==="PERSONAL"?v.shareCount===1&&v.shareAmount===null&&!v.shareWith:v.shareCount>=2,"Invalid sharing configuration").refine(v=>v.shareAmount===null||(Number(v.shareAmount)<=Number(v.amount)&&(!["COP","CLP"].includes(v.currency)||Number(v.shareAmount)%1===0)),"Personal contribution must not exceed plan total and must match currency precision");
export const chargeSchema=z.object({amount,chargedAt:dateOnly,status:z.enum(["REPORTED","INVOICED","CONFIRMED"]),note:z.string().trim().max(300).optional()}).strict();
export const authSchema=z.object({email:z.string().trim().email().max(254).transform(v=>v.toLowerCase()),password:z.string().min(12).max(128)}).strict();
export const LEGAL_VERSION="beta-1.0-2026-12-29";
export const registerSchema=authSchema.extend({name:z.string().trim().min(1).max(80),legalVersion:z.literal(LEGAL_VERSION).optional(),lang:z.enum(["es","en"]).default("es")});
export function monthlyFactor(f:string){return ({WEEKLY:52/12,MONTHLY:1,QUARTERLY:1/3,SEMIANNUAL:1/6,YEARLY:1/12} as Record<string,number>)[f]??0;}
export function datesUntil(date:string,today:string){return Math.round((Date.parse(date.slice(0,10))-Date.parse(today.slice(0,10)))/86400000);}

export function expectedCharge(s:{amount:unknown;currency:string;shareMode?:string;shareCount?:number;shareAmount?:unknown}){if(s.shareMode!=="MEMBER")return Number(s.amount);const n=s.shareAmount==null?Number(s.amount)/Math.max(2,s.shareCount||2):Number(s.shareAmount);const f=["COP","CLP"].includes(s.currency)?1:100;return Math.round((n+Number.EPSILON)*f)/f;}

export function scheduledChargeId(subscriptionId:string,scheduledDay:string){return "scheduled:"+subscriptionId+":"+scheduledDay;}
