import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createCommercialTestDisputeHandler} from "../_shared/commercial-test-dispute-handler.mjs";
// Separate release switch and webhook secret. No fallback to Live or ordinary-payment secrets.
Deno.serve(createCommercialTestDisputeHandler({
 projectUrl:Deno.env.get("SUPABASE_URL"),
 serviceKey:Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
 config:{
  enabled:Deno.env.get("COMMERCIAL_TEST_DISPUTE_INGESTION_ENABLED")==="true"&&Deno.env.get("DIMW_TEST_PAYMENT_LANE_ENABLED")==="true",
  mode:Deno.env.get("RAZORPAY_MODE"),
  accountId:Deno.env.get("RAZORPAY_TEST_ACCOUNT_ID"),
  keyId:Deno.env.get("RAZORPAY_TEST_KEY_ID"),
  keySecret:Deno.env.get("RAZORPAY_TEST_KEY_SECRET"),
  webhookSecret:Deno.env.get("RAZORPAY_TEST_DISPUTE_WEBHOOK_SECRET")
 }
}));
