import {test} from "node:test";
import assert from "node:assert/strict";
import {signals,sumMonthly,splitContribution} from "../src/insightMath.ts";
const sub={id:"1",name:"Spotify",category:"ENTERTAINMENT",amount:"10000",currency:"COP",frequency:"MONTHLY",status:"ACTIVE",nextCharge:"2027-01-03",charges:[]};
const charge=(id,amount,date,currency="COP",status="CONFIRMED")=>({id,amount,expectedAmount:"10000",currency,chargedAt:date,status});
test("signals distinguish potential extra charges and avoid mixing currencies or reported items",()=>{const items=signals([{...sub,charges:[charge("a","10000","2026-10-03"),charge("b","12000","2026-11-03"),charge("c","12000","2026-11-03"),charge("d","15","2026-12-03","USD"),charge("e","20000","2026-12-04","COP","REPORTED")]}]);assert.deepEqual(items.map(s=>s.kind).sort(),["duplicate","increase","unexpected"]);});
test("simulation only counts active personal contribution per currency",()=>{assert.deepEqual(sumMonthly([{...sub,shareMode:"OWNER",shareCount:2},{...sub,id:"2",currency:"USD",amount:"12",frequency:"YEARLY"},{...sub,id:"3",status:"CANCELLED"}]),{COP:5000,USD:1});});
test("contribution allocation preserves whole units and uses only own share for members",()=>{assert.deepEqual(splitContribution({...sub,shareMode:"OWNER",shareCount:3}),["3334","3333"]);assert.deepEqual(splitContribution({...sub,shareMode:"MEMBER",shareCount:3}),["3333"]);});
