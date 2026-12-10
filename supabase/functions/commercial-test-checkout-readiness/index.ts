// Testing001-only, read-only readiness signal. Never exposes credentials,
// account identities, individual environment values or provider responses.
Deno.serve((req:Request)=>{
 const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 const reply=(status:number,ready:boolean)=>new Response(JSON.stringify({ready}),{status,headers});
 if(req.method!=="GET")return reply(405,false);
 const ready=Deno.env.get("SUPABASE_URL")==="https://vctyqqzedytovfsayqae.supabase.co"&&
  Deno.env.get("BMW_COMMERCIAL_TEST_CHECKOUT_ENABLED")==="true"&&
  Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED")==="true"&&
  Deno.env.get("RAZORPAY_MODE")==="test"&&
  /^rzp_test_[A-Za-z0-9]+$/.test(Deno.env.get("RAZORPAY_KEY_ID")||"")&&
  Boolean(Deno.env.get("RAZORPAY_KEY_SECRET"))&&Boolean(Deno.env.get("SUPABASE_ANON_KEY"))&&Boolean(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
 return reply(ready?200:503,ready);
});
