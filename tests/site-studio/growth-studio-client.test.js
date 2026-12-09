import test from "node:test";
import assert from "node:assert/strict";
import {percentBps,durationHours,optionalExpiry,discountFinal,validateGrowthOverview} from "../../src/site-studio/commercial/growth-studio-client.js";
test("special discount and commission boundaries",()=>{
 assert.equal(percentBps("90",1,9000),9000);
 assert.equal(percentBps("50",3001,5000),5000);
 for(const [v,min,max] of [["50.01",3001,5000],["90.01",1,9000],["30",3001,5000],["2e1",1,9000]])assert.throws(()=>percentBps(v,min,max));
});
test("custom durations and optional expiry",()=>{
 assert.equal(durationHours("7","days"),168);
 assert.equal(durationHours("1","weeks"),168);
 assert.equal(durationHours("24","hours"),24);
 assert.throws(()=>durationHours("366","days"));
 assert.throws(()=>durationHours("0","days"));
 assert.equal(optionalExpiry(""),null);
 assert.throws(()=>optionalExpiry("2000-01-01"));
});
test("price preview rounds up without exceeding requested discount",()=>{
 assert.equal(discountFinal(69900,9000),6990);
 assert.equal(discountFinal(249900,9000),24990);
 assert.equal(discountFinal(69901,9000),6991);
});
test("malformed owner data fails closed",()=>{
 assert.equal(validateGrowthOverview({enabled:false,catalog:[],passes:[],offers:[],rates:[]}).enabled,false);
 assert.throws(()=>validateGrowthOverview({enabled:true,catalog:[]}));
});
