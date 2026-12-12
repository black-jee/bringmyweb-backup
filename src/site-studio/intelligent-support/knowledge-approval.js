// Pure review-state planning only: NOT authorization or a persistence mechanism.
// A future server must authenticate owner AAL2, check active account, serialize revisions,
// record reviewer identity and timestamp, and publish only after explicit owner approval.
const allowed=Object.freeze({draft:Object.freeze(["in_review"]),in_review:Object.freeze(["draft","approved"]),approved:Object.freeze(["retired"]),retired:Object.freeze([])});
export function planKnowledgeTransition(record,next,{expectedRevision}={}){
 if(!record||typeof record.id!=="string"||!Number.isSafeInteger(record.revision)||record.revision<1||record.revision!==expectedRevision||!Object.hasOwn(allowed,record.state)||!allowed[record.state].includes(next))throw Error("knowledge_transition_invalid");
 if(next==="approved"&&(!Array.isArray(record.sources)||!record.sources.length||record.sources.some(s=>!s||!/^[0-9a-f]{40}$/.test(s.commit)||typeof s.path!=="string"||!/^src\/site-studio\/[a-zA-Z0-9_./-]+$/.test(s.path)||s.path.split("/").some(part=>part===".."||part==="."||part===""))))throw Error("knowledge_sources_required");
 return Object.freeze({id:record.id,revision:record.revision,from:record.state,to:next,requiresOwnerAuthorization:true});
}
