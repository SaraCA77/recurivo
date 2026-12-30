import {z} from "zod";
import {currency,dateOnly} from "./domain";
export const monthSchema=z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const price=z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);
export const reviewSchema=z.object({month:monthSchema,usage:z.enum(["DAILY","WEEKLY","RARE","NEVER"])}).strict();
export const savingSchema=z.object({name:z.string().trim().min(1).max(100),month:monthSchema,amount:price,currency,reason:z.enum(["CANCELLED","PAUSED","PLAN","OTHER"])}).strict().refine(d=>Number(d.amount)>0&&(!["COP","CLP"].includes(d.currency)||Number(d.amount)%1===0),"Invalid saving amount");
export const periodSchema=z.object({period:dateOnly,rows:z.array(z.object({alias:z.string().trim().min(1).max(80),amount:price,paid:z.boolean()}).strict()).min(1).max(99)}).strict();
export function validPeriodRows(rows:z.infer<typeof periodSchema>["rows"],currency:string,count:number){
 return rows.length===count && rows.every(r=>!["COP","CLP"].includes(currency)||Number(r.amount)%1===0);
}
