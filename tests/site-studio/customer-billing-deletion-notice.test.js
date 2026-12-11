import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../../src/site-studio/SiteStudioWorkspace.jsx",import.meta.url),"utf8");
test("receipt retrieval is offered before deletion without a compulsory extra step",()=>{
 const start=src.indexOf('onSubmit={deleteMyAccount}'),end=src.indexOf("</form>}",start);
 assert.ok(start>=0&&end>start);
 const section=src.slice(start,end);
 assert.match(section,/customerIdentityPreview&&<div className="bmw-account-retained-documents">/);
 assert.match(section,/Once your account is deleted, you cannot sign in to retrieve those documents/);
 assert.match(section,/type="button" disabled=\{deletionBusy\} onClick=\{\(\)=>setScreen\("billing"\)\}>Review &amp; download receipts/);
 assert.match(section,/CUSTOMER_SUPPORT_ENABLED&&!deletionPaymentBlocked/);
 assert.match(section,/deletionConfirmation !== "DELETE"/);
 assert.doesNotMatch(section,/receiptDownloaded|documentsConfirmed|requireReceiptDownload/);
});
