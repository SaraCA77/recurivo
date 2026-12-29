import {test} from "node:test";
import assert from "node:assert/strict";
import {paginate} from "../src/pagination.ts";

const items=Array.from({length:12},(_,i)=>i+1);
test("Summary shows five items per page and correct count",()=>{
 assert.deepEqual(paginate(items,1),{page:1,pages:3,total:12,first:1,last:5,items:[1,2,3,4,5]});
 assert.deepEqual(paginate(items,2),{page:2,pages:3,total:12,first:6,last:10,items:[6,7,8,9,10]});
 assert.deepEqual(paginate(items,3),{page:3,pages:3,total:12,first:11,last:12,items:[11,12]});
});
test("Deleting last page clamps to the previous valid page",()=>assert.deepEqual(paginate(items.slice(0,10),3),{page:2,pages:2,total:10,first:6,last:10,items:[6,7,8,9,10]}));
test("Empty and out-of-range pages are valid",()=>{
 assert.deepEqual(paginate([],5),{page:1,pages:1,total:0,first:0,last:0,items:[]});
 assert.equal(paginate(items,0).page,1);
 assert.equal(paginate(items,99).page,3);
});
