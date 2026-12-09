import {test} from "node:test";
import assert from "node:assert/strict";
import {validateCatalogue,validateDraftReview,publishingCards,flexReview,priceLabel,shortPlanReview,selectedPublishingTerm} from "../../src/site-studio/commercial/commercial-plan-presentation.mjs";
const bio="tpl_biostudio_v1",skill="tpl_skillbridge_education_v1";
const catalogue=(packageId,prices)=>({review_only:true,currency:"INR",package_id:packageId,prices});
const row=(days,first,regular,account)=>({days,revision:1,first_minor:first,standard_minor:regular,...(account?{account_price:account}:{})});
const review=(days,due,regular,reason,revision=1)=>({review_only:true,currency:"INR",days,revision,due_minor:due,renewal_minor:regular,price_reason:reason});
const base=[row(90,54900,69900,{due_minor:54900,price_reason:"introductory"}),row(365,199900,199900,{due_minor:199900,price_reason:"standard"})];
test("same account price and card order before editing and at publish",()=>{
 const rows=validateCatalogue(catalogue(bio,base),bio);
 const before=publishingCards(bio,rows),after=publishingCards(bio,rows,{90:validateDraftReview(review(90,54900,69900,"introductory"),90),365:validateDraftReview(review(365,199900,199900,"standard"),365)});
 const facts=cards=>cards.map(c=>[c.days,c.displayMinor,c.standardMinor,c.discountMinor,c.proposed,c.bestDailyValue]);
 assert.deepEqual(facts(before),facts(after));assert.deepEqual(before.map(c=>c.days),[30,90,365]);
 assert.equal(before[0].proposed,true);assert.equal(before[0].displayMinor,39900);
 assert.equal(before[1].discountMinor,15000);assert.equal(before[2].bestDailyValue,true);
});
test("private offer and standard renewal match across surfaces",()=>{
 for(const [due,reason] of [[51000,"personal"],[69900,"standard"]]){
  const rows=validateCatalogue(catalogue(bio,[row(90,54900,69900,{due_minor:due,price_reason:reason})]),bio);
  const before=publishingCards(bio,rows)[1],after=publishingCards(bio,rows,{90:validateDraftReview(review(90,due,69900,reason),90)})[1];
  assert.equal(before.displayMinor,after.displayMinor);assert.equal(before.reason,after.reason);
 }
 assert.equal(priceLabel("exceptional"),"Private offer");
});
test("actual price revision change is highlighted rather than silently hidden",()=>{
 const rows=validateCatalogue(catalogue(bio,base),bio);
 const card=publishingCards(bio,rows,{90:validateDraftReview(review(90,79900,79900,"standard",2),90)})[1];
 assert.equal(card.changed,true);assert.equal(card.displayMinor,79900);
});
test("legacy catalogue is an honest reference, not a fabricated eligible discount",()=>{
 const rows=validateCatalogue(catalogue(bio,[row(90,54900,69900)]),bio);
 const card=publishingCards(bio,rows)[1];
 assert.equal(card.displayMinor,69900);assert.equal(card.firstMinor,54900);assert.equal(card.accountReviewed,false);assert.equal(card.discountMinor,0);
});
test("invalid package, duplicate terms, inconsistent offers and bogus currency fail closed",()=>{
 assert.throws(()=>validateCatalogue(catalogue(skill,base),bio));
 assert.throws(()=>validateCatalogue(catalogue(bio,[base[0],base[0]]),bio));
 assert.throws(()=>validateCatalogue(catalogue(bio,[row(90,54900,69900,{due_minor:51000,price_reason:"standard"})]),bio));
 assert.throws(()=>validateCatalogue(catalogue(bio,[row(90,54900,69900,{due_minor:53000,price_reason:"introductory"})]),bio));
 assert.throws(()=>validateDraftReview({...review(90,54900,69900,"introductory"),currency:"USD"},90));
 assert.throws(()=>validateDraftReview(review(90,54900,69900,"standard"),90));
 assert.throws(()=>validateDraftReview(review(90,69900,69900,"personal"),90));
});
test("monthly preview is never a 30-day Flex quote and is cheaper than 30 days at the proposed daily rate",()=>{
 for(const packageId of [bio,skill]){
  const monthly=publishingCards(packageId,[])[0],flex=flexReview(packageId,"days","30");
  assert.equal(monthly.kind,"monthly");assert.equal(monthly.proposed,true);assert.ok(monthly.displayMinor<flex.totalMinor);
  assert.equal(flex.days,30);
 }
 assert.equal(publishingCards("unknown",[]).some(c=>c.kind==="monthly"),false);
 assert.equal(flexReview("unknown","days",7),null);
});
test("Flex calculator never exceeds budget, caps at 30 days and preserves exact paise",()=>{
 assert.deepEqual(flexReview(bio,"budget","15.15"),{days:1,dailyMinor:1500,totalMinor:1500,unspentMinor:15});
 assert.equal(flexReview(bio,"budget","0.29").unspentMinor,29);
 assert.equal(flexReview(skill,"budget","18.99").days,0);
 assert.equal(flexReview(bio,"budget","14.999").unspentMinor,1499);
 assert.equal(flexReview(bio,"budget","100000").days,30);
 assert.equal(flexReview(bio,"days","-1").days,0);
 assert.equal(flexReview(bio,"days","99").days,30);
});

test("server catalogue uses a distinct monthly SKU and current Flex revision without making either payable",()=>{
 const raw={...catalogue(bio,base),monthly:{kind:"monthly",sku:"commercial_test_monthly",days:30,revision:2,amount_minor:42900,review_only:true,payment_enabled:false},flex:{kind:"flex",sku:"commercial_test_flex",revision:3,daily_minor:1700,max_days:30,review_only:true,payment_enabled:false}};
 const plans=shortPlanReview(raw,bio),rows=validateCatalogue(raw,bio);
 assert.equal(publishingCards(bio,rows,{},plans)[0].displayMinor,42900);
 assert.equal(publishingCards(bio,rows,{},plans)[0].proposed,true);
 assert.equal(flexReview(bio,"days","30",plans).totalMinor,51000);
 assert.throws(()=>shortPlanReview({...raw,monthly:{...raw.monthly,sku:"commercial_test_flex"}},bio));
 assert.throws(()=>shortPlanReview({...raw,monthly:{...raw.monthly,payment_enabled:true}},bio));
 assert.throws(()=>shortPlanReview({...raw,flex:{...raw.flex,daily_minor:999}},bio));
 const absent=shortPlanReview({...raw,monthly:null,flex:null},bio);
 assert.equal(publishingCards(bio,rows,{},absent).some(c=>c.kind==="monthly"),false);
 assert.equal(flexReview(bio,"days","7",absent),null);
});
test("exceptional discounts up to 90 percent are identical on both surfaces and validated to the paise",()=>{
 const raw=catalogue(bio,[row(90,54900,69900,{due_minor:6990,price_reason:"exceptional",discount_bps:9000})]);
 const rows=validateCatalogue(raw,bio);
 const q=validateDraftReview({...review(90,6990,69900,"exceptional"),discount_bps:9000},90);
 assert.equal(publishingCards(bio,rows)[1].displayMinor,6990);
 assert.equal(publishingCards(bio,rows,{90:q})[1].displayMinor,6990);
 assert.equal(publishingCards(bio,rows,{90:q})[1].discountMinor,62910);
 assert.throws(()=>validateDraftReview({...q,due_minor:6989},90));
 assert.throws(()=>validateDraftReview({...q,discount_bps:9001},90));
 assert.throws(()=>validateCatalogue(catalogue(bio,[row(90,54900,69900,{due_minor:6989,price_reason:"exceptional",discount_bps:9000})]),bio));
});

test("scheduled offer label is limited to matching eligible price and never shown for a renewal or private offer",()=>{
 const campaign={title:"Launch offer",ends_at:"2099-01-01T00:00:00Z"};
 const entry={...row(90,50000,69900,{due_minor:50000,price_reason:"introductory"}),campaign};
 const rows=validateCatalogue(catalogue(bio,[entry]),bio);
 assert.deepEqual(publishingCards(bio,rows)[1].campaign,campaign);
 assert.equal(publishingCards(bio,rows,{90:validateDraftReview(review(90,54900,69900,"introductory"),90)})[1].campaign,null);
 const renewal=validateCatalogue(catalogue(bio,[{...entry,account_price:{due_minor:69900,price_reason:"standard"}}]),bio);
 assert.equal(publishingCards(bio,renewal)[1].campaign,null);
 assert.throws(()=>validateCatalogue(catalogue(bio,[{...entry,campaign:{...campaign,ends_at:"bad"}}]),bio));
});

test("server release gates expose monthly and Flex independently without changing their prices",()=>{
 const raw={...catalogue(bio,base),payment_enabled:true,monthly:{kind:"monthly",sku:"commercial_test_monthly",days:30,revision:1,amount_minor:39900,review_only:true,payment_enabled:true},flex:{kind:"flex",sku:"commercial_test_flex",max_days:30,revision:1,daily_minor:1500,review_only:true,payment_enabled:false}};
 const plans=shortPlanReview(raw,bio);
 assert.equal(publishingCards(bio,validateCatalogue(raw,bio),{},plans)[0].proposed,false);
 assert.equal(plans.monthly.paymentEnabled,true);
 assert.equal(plans.flex.paymentEnabled,false);
 assert.equal(shortPlanReview({...raw,monthly:{...raw.monthly,payment_enabled:false},flex:{...raw.flex,payment_enabled:true}},bio).flex.paymentEnabled,true);
 assert.throws(()=>shortPlanReview({...raw,payment_enabled:false},bio));
 assert.throws(()=>validateCatalogue({...raw,payment_enabled:"true"},bio));
});
test("direct plan selection cannot override existing order or a closed independent gate",()=>{
 const state={enabled:true,monthly_enabled:true,flex_enabled:true,reservation:null};
 assert.deepEqual(selectedPublishingTerm({kind:"monthly",days:30},state),{term:"monthly",flex:null});
 assert.deepEqual(selectedPublishingTerm({kind:"fixed",days:90},state),{term:"90",flex:null});
 assert.deepEqual(selectedPublishingTerm({kind:"fixed",days:365},state),{term:"365",flex:null});
 assert.deepEqual(selectedPublishingTerm({kind:"flex",days:30,totalMinor:45000,unspentMinor:0},state),{term:"30",flex:{due_minor:45000,unspent_budget_minor:0}});
 for(const c of [{kind:"monthly",days:29},{kind:"fixed",days:30},{kind:"flex",days:0,totalMinor:0,unspentMinor:0},{kind:"flex",days:31,totalMinor:45000,unspentMinor:0},{kind:"flex",days:6,totalMinor:9000,unspentMinor:-1}])assert.equal(selectedPublishingTerm(c,state),null);
 assert.equal(selectedPublishingTerm({kind:"monthly",days:30},{...state,monthly_enabled:false}),null);
 assert.equal(selectedPublishingTerm({kind:"flex",days:6,totalMinor:9000,unspentMinor:null},{...state,flex_enabled:false}),null);
 assert.equal(selectedPublishingTerm({kind:"fixed",days:90},{...state,reservation:{id:"existing"}}),null);
 assert.equal(selectedPublishingTerm({kind:"fixed",days:90},{...state,enabled:false}),null);
});

test("Monthly and Flex campaigns show their actual savings and reject inconsistent reference prices",()=>{
 const deadline={title:"Launch special",ends_at:"2099-01-01T00:00:00Z"};
 const raw={...catalogue(bio,base),payment_enabled:true,monthly:{kind:"monthly",sku:"commercial_test_monthly",days:30,revision:2,amount_minor:29900,regular_minor:39900,campaign:deadline,review_only:true,payment_enabled:true},flex:{kind:"flex",sku:"commercial_test_flex",max_days:30,revision:2,daily_minor:1200,regular_minor:1500,campaign:deadline,review_only:true,payment_enabled:true}};
 const short=shortPlanReview(raw,bio),card=publishingCards(bio,validateCatalogue(raw,bio),{},short)[0];
 assert.equal(card.displayMinor,29900);assert.equal(card.discountMinor,10000);assert.deepEqual(card.campaign,deadline);
 assert.equal(flexReview(bio,"budget","100",short).days,8);assert.equal(flexReview(bio,"budget","100",short).totalMinor,9600);assert.equal(short.flex.regularMinor,1500);
 assert.throws(()=>shortPlanReview({...raw,monthly:{...raw.monthly,campaign:null}},bio));
 assert.throws(()=>shortPlanReview({...raw,monthly:{...raw.monthly,regular_minor:29900}},bio));
 assert.throws(()=>shortPlanReview({...raw,flex:{...raw.flex,regular_minor:10001}},bio));
 assert.throws(()=>shortPlanReview({...raw,flex:{...raw.flex,campaign:{...deadline,ends_at:"invalid"}}},bio));
});
