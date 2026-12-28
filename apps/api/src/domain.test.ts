import {test} from "node:test";
import assert from "node:assert/strict";
import {dateOnly,methodSchema,subscriptionSchema,monthlyFactor,datesUntil} from "./domain";
import {hashPassword,verifyPassword,requiredSecret} from "./security";
test("dates reject impossible days",()=>{assert.equal(dateOnly.safeParse("2027-02-30").success,false);assert.equal(dateOnly.safeParse("2028-02-29").success,true);assert.equal(datesUntil("2027-01-01","2026-12-31"),1);});
test("payment methods reject full card numbers",()=>{assert.equal(methodSchema.safeParse({label:"Nu",kind:"CREDIT",last4:"1111222233334444"}).success,false);});
test("subscription preserves currency precision",()=>{const v={name:"Netflix",category:"ENTERTAINMENT",amount:"26900",currency:"COP",frequency:"MONTHLY",status:"ACTIVE",nextCharge:"2027-01-15",autoRenew:true,notify:true};assert.equal(subscriptionSchema.safeParse(v).success,true);assert.equal(subscriptionSchema.safeParse({...v,amount:"10.20"}).success,false);assert.equal(subscriptionSchema.safeParse({...v,amount:"-1"}).success,false);assert.equal(monthlyFactor("YEARLY"),1/12);});
test("password hashes are salted and verified",async()=>{let a=await hashPassword("correct horse battery staple");let b=await hashPassword("correct horse battery staple");assert.notEqual(a,b);assert.equal(await verifyPassword("correct horse battery staple",a),true);assert.equal(await verifyPassword("wrong",a),false);assert.throws(()=>requiredSecret("short"));});
