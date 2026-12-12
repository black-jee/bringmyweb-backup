import {KNOWLEDGE_ARTICLES} from "./knowledge-catalogue.js";
import {articleView,searchKnowledge,normalizeHelp} from "./knowledge-engine.js";
export {normalizeHelp};
export const HELP_ARTICLES=Object.freeze(KNOWLEDGE_ARTICLES.map(a=>Object.freeze(articleView(a))));
export const HELP_CATEGORIES=Object.freeze(["All",...new Set(HELP_ARTICLES.map(a=>a.category))]);
export function findHelpArticles(query,category="All"){return searchKnowledge(query,{category});}
export function helpContext(projectId,kind){return kind==="refund"?"Billing":projectId?"Publishing":"All";}
