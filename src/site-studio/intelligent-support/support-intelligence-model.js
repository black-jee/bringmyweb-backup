import {KNOWLEDGE_ARTICLES,KNOWLEDGE_VERSION} from "./knowledge-catalogue.js";
import {SUPPORT_THREADS_ENABLED} from "./support-thread-model.js";
export const INTELLIGENCE_ENABLED=SUPPORT_THREADS_ENABLED&&import.meta.env?.VITE_SITE_SUPPORT_INTELLIGENCE_ENABLED==="true";
export const CATALOGUE_BLOB="a9b557b47c7d51664f5a1e5def28f0be88168e20";
const known=new Set(KNOWLEDGE_ARTICLES.map(a=>a.id));
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const date=v=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function topicPayload(answer,eventId){
 if(!uuid(eventId)||answer?.version!==KNOWLEDGE_VERSION)throw Error("invalid_question_event");
 const topic=answer.kind==="verified_guidance"&&known.has(answer.articleId)&&answer.revision===1?answer.articleId:"unknown";
 return {p_event:eventId,p_topic:topic,p_version:KNOWLEDGE_VERSION};
}
export function validateSummary(s){
 if(!s||s.version!==1||!date(s.as_of)||!date(s.since)||!["open_requests","open_customers","question_customers","question_count","guide_confirmed","guide_feedback","ticket_confirmed"].every(k=>integer(s[k]))||s.open_customers>s.open_requests||s.question_customers>s.question_count||s.guide_confirmed>s.guide_feedback||s.guide_feedback>s.question_count)throw Error("invalid_support_summary");
 if(!Array.isArray(s.topics)||s.topics.length>known.size+1||new Set(s.topics.map(t=>t?.topic)).size!==s.topics.length||s.topics.some(t=>!t||!(known.has(t.topic)||t.topic==="unknown")||!["questions","customers","solved","feedback"].every(k=>integer(t[k]))||t.customers>t.questions||t.customers>s.question_customers||t.solved>t.feedback||t.feedback>t.questions||t.topic==="unknown"&&t.feedback!==0)||s.topics.reduce((n,t)=>n+t.questions,0)!==s.question_count||s.topics.reduce((n,t)=>n+t.solved,0)!==s.guide_confirmed||s.topics.reduce((n,t)=>n+t.feedback,0)!==s.guide_feedback)throw Error("invalid_support_topics");
 if(!Array.isArray(s.priority)||s.priority.length!==Math.min(10,s.open_requests)||new Set(s.priority.map(t=>t?.ticket_id)).size!==s.priority.length||s.priority.some(t=>!t||!uuid(t.ticket_id)||typeof t.subject!=="string"||!["new","in_progress"].includes(t.status)||!date(t.created_at)))throw Error("invalid_support_queue");
 if(!Array.isArray(s.reviews)||s.reviews.length!==known.size||new Set(s.reviews.map(r=>r?.article_id)).size!==known.size||s.reviews.some(r=>!r||!known.has(r.article_id)||r.revision!==1||r.knowledge_version!==KNOWLEDGE_VERSION||r.catalogue_blob!==CATALOGUE_BLOB||![null,"approved","changes_requested"].includes(r.decision)||(r.decision===null?r.reviewed_at!==null:!date(r.reviewed_at))))throw Error("invalid_knowledge_reviews");
 return s;
}
export function reviewPayload(row,decision){
 if(!row||!known.has(row.article_id)||row.revision!==1||row.knowledge_version!==KNOWLEDGE_VERSION||row.catalogue_blob!==CATALOGUE_BLOB||row.decision!==null||!["approved","changes_requested"].includes(decision))throw Error("invalid_review");
 return {p_article:row.article_id,p_revision:row.revision,p_version:row.knowledge_version,p_blob:row.catalogue_blob,p_decision:decision};
}
export function validateResolution(value,ticket){
 if(!value||value.ticket_id!==ticket||!uuid(ticket)||!(value.resolution_at===null||date(value.resolution_at))||typeof value.confirmed!=="boolean"||value.confirmed&&value.resolution_at===null)throw Error("invalid_resolution");
 return value;
}
