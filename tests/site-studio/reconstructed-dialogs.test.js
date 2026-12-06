import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source = path => readFile(new URL("../../src/site-studio/" + path, import.meta.url), "utf8");
const workspace = await source("SiteStudioWorkspace.jsx");
const consent = await source("reconstruction/PaymentConsentDialog.jsx");
const refund = await source("reconstruction/RefundReviewDialog.jsx");
const section = (start,end) => workspace.slice(workspace.indexOf(start),workspace.indexOf(end,workspace.indexOf(start)+start.length));
test("upgrade consent precedes order creation and cancellation stops the operation",()=>{
  const upgrade=section("const startUpgradeCheckout","const retryProductionPublication");
  assert.match(upgrade,/const approved = await requestPaymentConsent/);
  assert.ok(upgrade.indexOf("if (!approved) return;") < upgrade.indexOf("create-site-live-payment-upgrade-order"));
  assert.match(upgrade,/money\(dueMinor\)/);
  assert.match(upgrade,/money\(creditMinor\)/);
});
test("changed amount requires approval and cancellation preserves the existing order",()=>{
  const upgrade=section("const approveLockedAmount","const Razorpay = await loadRazorpayCheckout");
  assert.match(upgrade,/money\(order.amount\)/);
  assert.match(upgrade,/if \(!approveLockedAmount\) \{[\s\S]*rememberUpgradeOrder\([\s\S]*amountMinor: order.amount[\s\S]*return;/);
});
test("payment consent rejects navigation away and resolves at most once",()=>{
  assert.match(workspace,/paymentConsentResolver.current \|\| screenRef.current !== "publish-plans"/);
  assert.match(workspace,/screen !== "publish-plans" && paymentConsentResolver.current\) resolvePaymentConsent\(false\)/);
  assert.match(consent,/if \(resolved.current\) return;/);
  assert.match(consent,/onCancel=.*resolve\(false\)/);
});
test("refund review revalidates the exact current order and production release",()=>{
  const submit=section("const submitRefundReview","useEffect(() =>");
  assert.match(submit,/order.order_id === refundReviewTarget.id && order.order_kind === refundReviewTarget.kind/);
  assert.match(submit,/!IS_PRODUCTION_DEPLOYMENT \|\| !SITE_PRODUCTION_PAYMENT_LANE_ENABLED/);
  assert.match(submit,/normalizeRefundReason\(raw\)/);
  assert.ok(submit.indexOf("refundRequestLock.current = true") < submit.indexOf("request_my_site_live_refund_review"));
  assert.match(refund,/minLength=\{10\} maxLength=\{1000\}/);
  assert.match(refund,/not an automatic refund/);
});
test("rename, unpublish and plan switching share a single submission lock",()=>{
  const action=section("const confirmWebsiteAction","const updatePassword");
  for(const name of ["applyWebsiteRename","applyWebsiteUnpublish","applyPlanSwitch"]) assert.ok(action.includes(name));
  assert.match(action,/websiteActionLock.current = true/);
  assert.match(action,/finally \{[\s\S]*websiteActionLock.current = false/);
  const plan=section("const applyPlanSwitch","const startPaidCheckout");
  assert.match(plan,/activeDraft\?\.projectId !== action.projectId/);
  assert.match(plan,/blockedPlanOrder\?\.transaction_id !== action.orderId/);
});
test("discard needs explicit approval and browser navigation retains its native safeguard",()=>{
  assert.match(workspace,/approved === true && pending\?\.screen === screen/);
  assert.match(workspace,/if \(editorDirty\) \{ setDiscardTarget/);
  assert.match(workspace,/const leave = window.confirm/);
  assert.match(consent,/Discard changes/);
});
