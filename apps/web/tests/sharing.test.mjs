import {test} from "node:test";
import assert from "node:assert/strict";
import {personalCost,outgoing,reviews} from "../src/sharing.ts";
const base={id:"1",name:"Spotify",category:"ENTERTAINMENT",amount:"30000",currency:"COP",frequency:"MONTHLY",status:"ACTIVE"};
test("individual existing records remain unchanged",()=>{assert.equal(personalCost(base),30000);assert.equal(outgoing(base),30000)});
test("owner pays full plan; member pays personal share",()=>{const s={...base,shareMode:"OWNER",shareCount:3};assert.equal(personalCost(s),10000);assert.equal(outgoing(s),30000);assert.equal(outgoing({...s,shareMode:"MEMBER"}),10000);assert.equal(personalCost({...s,shareAmount:"8000"}),8000)});
test("split precision",()=>{assert.equal(personalCost({...base,amount:"10000",shareMode:"OWNER",shareCount:3}),3333);assert.equal(personalCost({...base,amount:"10",currency:"USD",shareMode:"MEMBER",shareCount:3}),3.33)});
test("recommendations only active and separate currencies",()=>{const r=reviews([{...base,name:"Netflix"},{...base,id:"2",name:"Disney+",amount:"10",currency:"USD"},{...base,id:"3",name:"Prime Video",status:"CANCELLED"}]);assert.equal(r.length,1);assert.equal(r[0].kind,"streaming");assert.deepEqual(r[0].monthly,{COP:30000,USD:10})});
test("infrastructure and possible duplicate advice",()=>{const r=reviews([{...base,name:"GoDaddy",category:"CLOUD"},{...base,name:"Hostinger",category:"CLOUD",id:"2"},{...base,name:"GoDaddy",category:"CLOUD",id:"3"}]);assert.deepEqual(r.map(x=>x.kind),["infra","duplicate"])});
