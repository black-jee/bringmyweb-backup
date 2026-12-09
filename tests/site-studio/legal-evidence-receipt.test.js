import test from "node:test";
import assert from "node:assert/strict";
import {evidenceArgs} from "../../src/site-studio/legal/evidence-receipt.js";
const id="11111111-1111-4111-8111-111111111111",now=Date.parse("2026-12-09T01:00:00Z");
const receipt={case_id:id,archive_reference:"synthetic_01",sha256:"a".repeat(64),bytes:63,verified_at:"2026-12-09T00:00:00Z",retain_until:"2027-01-01T00:00:00Z",verification:"local_original_download_match",deletion_authorized:false};
test("manual evidence receipt sends only allowed case metadata",()=>{assert.deepEqual(evidenceArgs(JSON.stringify(receipt),id,true,now),{p_case_id:id,p_archive_reference:"synthetic_01",p_sha256:"a".repeat(64),p_retain_until:"2027-01-01T00:00:00.000Z",p_confirmed:true});});
test("case mismatch, altered reference, unauthorized deletion or unconfirmed receipt rejected",()=>{for(const patch of [{case_id:"22222222-2222-4222-8222-222222222222"},{archive_reference:"private@example.org"},{deletion_authorized:true},{sha256:"bad"},{content:"unnecessary data"},{retain_until:"2020-01-01T00:00:00Z"}])assert.throws(()=>evidenceArgs(JSON.stringify({...receipt,...patch}),id,true,now));assert.throws(()=>evidenceArgs(JSON.stringify(receipt),id,false,now));});
