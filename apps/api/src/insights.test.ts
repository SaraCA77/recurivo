import {test} from "node:test";
import assert from "node:assert/strict";
import {reviewSchema,savingSchema,periodSchema,validPeriodRows} from "./insights";
test("usage and saving validation",()=>{assert.equal(reviewSchema.safeParse({month:"2026-13",usage:"NEVER"}).success,false);assert.equal(savingSchema.safeParse({name:"Netflix",month:"2026-12",amount:"10.50",currency:"COP",reason:"PLAN"}).success,false);assert.equal(savingSchema.safeParse({name:"Netflix",month:"2026-12",amount:"10.50",currency:"USD",reason:"PLAN"}).success,true);});
test("shared records respect participant counts and currency",()=>{const r=periodSchema.parse({period:"2026-12-29",rows:[{alias:"A",amount:"1000",paid:false}]});assert.equal(validPeriodRows(r.rows,"COP",1),true);assert.equal(validPeriodRows(r.rows,"COP",2),false);assert.equal(validPeriodRows([{alias:"A",amount:"1.5",paid:true}],"COP",1),false);});
