// Local incident-triage helper. Never sends reports, decides legal applicability,
// or implies that the platform has met any reporting or retention obligations.
export function assessIncidentDeadline({noticedAt,assessment,now=Date.now()}={}){
 if(!["reportable","not_reportable","undetermined"].includes(assessment))return {state:"assessment_required",deadline:null};
 if(typeof noticedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(noticedAt)||!Number.isFinite(now))return {state:"invalid_timestamp",deadline:null};
 const noticed=Date.parse(noticedAt);
 if(!Number.isFinite(noticed)||noticed>now)return {state:"invalid_timestamp",deadline:null};
 if(assessment==="not_reportable")return {state:"document_assessment",deadline:null};
 const deadline=noticed+6*60*60*1000;
 const remainingMs=deadline-now;
 return {state:assessment==="undetermined"?(remainingMs<=0?"urgent_assessment_overdue":"urgent_assessment"):(remainingMs<=0?"deadline_reached":"report_promptly"),deadline:new Date(deadline).toISOString(),remainingMs};
}
