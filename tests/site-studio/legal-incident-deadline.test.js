import test from "node:test";
import assert from "node:assert/strict";
import {assessIncidentDeadline} from "../../src/site-studio/legal/incident-deadline.js";
const noticedAt="2026-12-09T09:00:00+05:30",now=Date.parse("2026-12-09T04:30:00Z");
test("reportable incident uses original awareness time, not confirmation time",()=>{
 assert.deepEqual(assessIncidentDeadline({noticedAt,now,assessment:"reportable"}),{state:"report_promptly",deadline:"2026-12-09T09:30:00.000Z",remainingMs:18000000});
});
test("unknown reporting applicability requires urgent assessment",()=>{
 assert.equal(assessIncidentDeadline({noticedAt,now,assessment:"undetermined"}).state,"urgent_assessment");
 assert.equal(assessIncidentDeadline({noticedAt,now:now+6*3600000,assessment:"undetermined"}).state,"urgent_assessment_overdue");
});
test("deadline reached at the exact boundary",()=>{
 assert.equal(assessIncidentDeadline({noticedAt,now:now+5*3600000,assessment:"reportable"}).state,"deadline_reached");
});
test("invalid timestamps and explicit nonreportable decisions are distinguished",()=>{
 for(const value of ["2026-12-09T09:00:00","nonsense","2026-12-10T09:00:00Z"])assert.equal(assessIncidentDeadline({noticedAt:value,now,assessment:"reportable"}).state,"invalid_timestamp");
 assert.equal(assessIncidentDeadline({noticedAt,now,assessment:"not_reportable"}).state,"document_assessment");
 assert.equal(assessIncidentDeadline({noticedAt,now}).state,"assessment_required");
});
