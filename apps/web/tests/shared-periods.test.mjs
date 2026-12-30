import test from "node:test";
import assert from "node:assert/strict";
import {sharedCycle,sharedCycleOptions,contributionRows} from "../src/sharedPeriods.ts";
const sub={id:"s1",name:"Family",frequency:"MONTHLY",nextCharge:"2027-01-31",currency:"COP",amount:"30000",shareCount:3,shareMode:"OWNER"};
const dec={subscriptionId:"s1",period:"2026-12-15",mode:"OWNER",currency:"COP",rows:[{alias:"Ana",amount:"10000",paid:true},{alias:"Luis",amount:"10000",paid:false}]};
test("monthly periods follow the calendar and preserve legacy dates",()=>{
 assert.equal(sharedCycle(sub,"2026-12-29",[]),"2026-12-31");
 assert.equal(sharedCycle(sub,"2026-12-29",[dec]),"2026-12-15");
 assert.equal(sharedCycle(sub,"2027-01-01",[dec]),"2027-01-31");
 assert.equal(sharedCycle(sub,"2027-02-05",[dec]),"2027-02-28");
 const options=sharedCycleOptions(sub,"2027-01-01",[dec]);
 assert.ok(options.includes(dec.period));assert.ok(!options.includes("2026-12-31"));
});
test("new period copies aliases but never payment confirmations",()=>{
 const rows=contributionRows(sub,undefined,dec,true);
 assert.equal(rows[0].alias,"Ana");assert.equal(rows[0].paid,false);assert.equal(rows[0].amount,"10000");
 const saved=contributionRows(sub,dec,undefined,true);
 assert.equal(saved[0].paid,true);saved[0].paid=false;assert.equal(dec.rows[0].paid,true);
});
test("weekly and annual plans follow their own billing cycles",()=>{
 assert.equal(sharedCycle({...sub,frequency:"WEEKLY",nextCharge:"2027-01-04"},"2027-01-06",[]),"2027-01-04");
 assert.equal(sharedCycle({...sub,frequency:"YEARLY",nextCharge:"2027-06-23"},"2027-09-22",[]),"2027-06-23");
});
