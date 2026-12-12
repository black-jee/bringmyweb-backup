export const HELP_ARTICLES = Object.freeze([
  {
    "id": "start",
    "category": "Getting started",
    "title": "Create your first website",
    "keywords": "template gallery create shuru website banana",
    "body": "Open the template gallery, choose an available design and create your website. Open My Sites to return to your saved website."
  },
  {
    "id": "edit",
    "category": "Editing",
    "title": "Change your website layout",
    "keywords": "creative studio design colour color layout edit badal rang",
    "body": "Open your saved website in the editor. Use Change Layout where available, review the preview and save your changes before leaving."
  },
  {
    "id": "publish",
    "category": "Publishing",
    "title": "Publish or update your website",
    "keywords": "live publish republish online plan trial website live kaise",
    "body": "Open My Sites and select the website you want to publish. Follow the publishing options shown for that website. If an action is unavailable, check Billing or contact support. Do not assume payment is needed for every edit."
  },
  {
    "id": "payment",
    "category": "Billing",
    "title": "Payment made but website not ready",
    "keywords": "money deducted payment pending charge failed paisa kat gaya payment nahi",
    "body": "Check Billing for your payment status. If the result is uncertain, do not pay again just to retry. Contact support for verification. A bank debit alone does not confirm publishing access."
  },
  {
    "id": "refund",
    "category": "Billing",
    "title": "Ask about a refund",
    "keywords": "refund return money paisa wapas",
    "body": "Use the refund option in Help & Feedback when it is available for your account. Otherwise contact support. A support message does not approve or execute a refund."
  },
  {
    "id": "bio",
    "category": "Website enquiries",
    "title": "BioStudio customer enquiries",
    "keywords": "biostudio bio studio whatsapp inquiry enquiry customer message",
    "body": "BioStudio is WhatsApp-first. Customers use your configured WhatsApp contact instead of a separate website enquiry inbox. Check that the destination is correct."
  },
  {
    "id": "skill",
    "category": "Website enquiries",
    "title": "SkillBridge customer enquiries",
    "keywords": "skillbridge skill bridge form submissions leads inbox enquiry",
    "body": "For a SkillBridge website with a supported form, open My Sites and use the available enquiry action. If it is missing or no submissions appear, contact support."
  },
  {
    "id": "human",
    "category": "Getting started",
    "title": "Get help from the BringMyWeb team",
    "keywords": "contact human support ticket help feedback problem madad sahayata",
    "body": "Choose Ask a question or send feedback in the support form. You can attach a website if relevant. Check Your support history for the recorded request. Never include passwords, OTPs or card details."
  }
].map(Object.freeze));
export const HELP_CATEGORIES = Object.freeze(['All',...new Set(HELP_ARTICLES.map(a=>a.category))]);
export function normalizeHelp(value){return typeof value==="string"?value.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").replace(/\s+/g," ").trim():"";}
export function findHelpArticles(query,category="All"){const tokens=normalizeHelp(query).split(" ").filter(Boolean);return HELP_ARTICLES.filter(a=>category==="All"||a.category===category).map(a=>{const title=normalizeHelp(a.title),hay=normalizeHelp([a.title,a.category,a.keywords,a.body].join(" "));return {a,matched:tokens.every(t=>hay.includes(t)),score:tokens.reduce((s,t)=>s+(title.includes(t)?3:hay.includes(t)?1:0),0)};}).filter(x=>x.matched).sort((a,b)=>b.score-a.score).map(x=>x.a);}
export function helpContext(projectId,kind){return kind==="refund"?"Billing":projectId?"Publishing":"All";}
