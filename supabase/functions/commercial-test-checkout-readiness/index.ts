// Testing001-only read-only signal. Public response contains a single boolean.
// Startup logs contain only presence/scope booleans, never values or key IDs.
const target=Deno.env.get("SUPABASE_URL")==="https://vctyqqzedytovfsayqae.supabase.co";
const checks={
 target,
 checkoutFlag:Deno.env.get("BMW_COMMERCIAL_TEST_CHECKOUT_ENABLED")==="true",
 testLane:Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED")==="true",
 testMode:Deno.env.get("RAZORPAY_MODE")==="test",
 testKeyFormat:/^rzp_test_[A-Za-z0-9]+$/.test(Deno.env.get("RAZORPAY_KEY_ID")||""),
 providerSecretPresent:Boolean(Deno.env.get("RAZORPAY_KEY_SECRET")),
 anonKeyPresent:Boolean(Deno.env.get("SUPABASE_ANON_KEY")),
 serviceKeyPresent:Boolean(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))
};
const ready=Object.values(checks).every(Boolean);
if(target)console.info("commercial_checkout_readiness_flags "+JSON.stringify(checks));
Deno.serve((req:Request)=>{
 const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 const reply=(status:number,ready:boolean)=>new Response(JSON.stringify({ready}),{status,headers});
 if(req.method!=="GET")return reply(405,false);
 return reply(ready?200:503,ready);
});
