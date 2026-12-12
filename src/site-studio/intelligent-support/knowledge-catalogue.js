// Repository-reviewed baseline seeds. No runtime owner approval is implied.
export const KNOWLEDGE_SOURCE_COMMIT="6052b0ba500d72b42b6fb7c75ddc7cc4ddd83d01";
export const KNOWLEDGE_VERSION="2026-12-12.1";
export const SOURCE_PATHS=Object.freeze({
  "nav": "src/site-studio/refresh/StudioRefreshShell.jsx",
  "workspace": "src/site-studio/SiteStudioWorkspace.jsx",
  "registry": "src/site-studio/packages/registry.js",
  "editor": "src/site-studio/editor/EasyEditingTemplateEditor.jsx",
  "publish": "src/site-studio/editor/FlowPublishReview.jsx",
  "review": "src/site-studio/editor/flow-publishing.js",
  "access": "src/site-studio/entitlement-ui.js",
  "accessLabel": "src/site-studio/finance-v2/publishing-access-label.js",
  "checkout": "src/site-studio/finance-v2/FinancePublish.jsx",
  "history": "src/site-studio/finance-v2/FinanceHistory.jsx",
  "payments": "src/site-studio/finance-v2/billing-history-presentation.js",
  "refund": "src/site-studio/finance-v2/RefundPanels.jsx",
  "refundApi": "src/site-studio/finance-v2/useRefundApi.js",
  "bio": "src/site-studio/packages/bio-studio/Template.jsx",
  "enquiry": "src/site-studio/refresh/site-enquiry-access.js",
  "skill": "src/site-studio/packages/skillbridge-education/schema.json",
  "thread": "src/site-studio/intelligent-support/support-thread-model.js"
});
export const LOCALES=Object.freeze(["en","hi","hinglish"]);
const rows=[
  [
    "start",
    "Getting started",
    [
      "nav",
      "registry",
      "workspace"
    ],
    null,
    [
      "Create your first website",
      "Open Templates, choose an available design and create your website. Open My Sites to return to your saved website.",
      "create website|create your first website|how do i create a website|how to create website|template gallery"
    ],
    [
      "पहली वेबसाइट बनाएं",
      "Templates खोलें, उपलब्ध डिज़ाइन चुनें और वेबसाइट बनाएं। सहेजी वेबसाइट My Sites में मिलेगी।",
      "वेबसाइट कैसे बनाएं|पहली वेबसाइट|वेबसाइट बनाना"
    ],
    [
      "Website kaise banaye",
      "Templates kholo, available design chuno aur website banao. Saved website My Sites mein milegi.",
      "website kaise banaye|website banana|website kaise banau"
    ]
  ],
  [
    "edit",
    "Editing",
    [
      "editor",
      "workspace"
    ],
    null,
    [
      "Change your website layout",
      "Open your saved website in the editor. Use Change Layout where available, review the preview and save your changes before leaving.",
      "change layout|change your website layout|how do i change my layout|how to change layout|design colour color"
    ],
    [
      "वेबसाइट का लेआउट बदलें",
      "सहेजी वेबसाइट एडिटर में खोलें। जहां उपलब्ध हो, Change Layout चुनें, प्रीव्यू देखें और बदलाव सहेजें।",
      "लेआउट कैसे बदलें|डिज़ाइन बदलें|रंग बदलें"
    ],
    [
      "Layout kaise badle",
      "Saved website editor mein kholo. Change Layout available ho to use chuno, preview dekho aur changes save karo.",
      "layout kaise badle|layout badal|rang badal|design kaise badle"
    ]
  ],
  [
    "publish",
    "Publishing",
    [
      "publish",
      "review",
      "access"
    ],
    null,
    [
      "Publish or update your website",
      "Open My Sites and select your website. Review the draft and follow the publishing options. Draft review alone does not make it public. If existing access is active, use the available republish option.",
      "publish website|publish or update your website|how do i publish my website|how to publish website|republish website|live online"
    ],
    [
      "वेबसाइट पब्लिश करें",
      "My Sites में वेबसाइट चुनें। ड्राफ्ट जांचें और उपलब्ध publishing विकल्प अपनाएं। केवल ड्राफ्ट जांच से वेबसाइट लाइव नहीं होती। सक्रिय access होने पर उपलब्ध republish विकल्प उपयोग करें।",
      "वेबसाइट कैसे पब्लिश करें|वेबसाइट लाइव कैसे करें|दोबारा पब्लिश"
    ],
    [
      "Website live kaise kare",
      "My Sites mein website chuno, draft review karo aur publishing options follow karo. Sirf review se website live nahi hoti. Active access ho to available republish option use karo.",
      "website live kaise kare|publish kaise kare|republish kaise kare"
    ]
  ],
  [
    "payment",
    "Billing",
    [
      "checkout",
      "history",
      "payments"
    ],
    null,
    [
      "Payment made but website not ready",
      "Check Billing for your payment status. If the result is uncertain, do not pay again just to retry. Contact support for verification. A bank debit alone does not confirm publishing access.",
      "payment|payment made but website not ready|money deducted|payment pending|payment failed|payment successful but website not published|my payment is not showing"
    ],
    [
      "पैसे कटे लेकिन वेबसाइट तैयार नहीं",
      "Billing में भुगतान की स्थिति देखें। स्थिति अस्पष्ट हो तो दोबारा भुगतान न करें। सत्यापन के लिए सहायता लें। बैंक से पैसे कटना अपने आप publishing access की पुष्टि नहीं है।",
      "पैसे कट गए|पेमेंट अटका है|भुगतान हो गया वेबसाइट लाइव नहीं"
    ],
    [
      "Paisa kat gaya",
      "Billing mein payment status dekho. Confirm nahi hai to dobara pay mat karo; support se verify karao. Bank debit se publishing access confirm nahi hota.",
      "paisa kat gaya|payment nahi dikha|payment atka hai|paise kat gaye"
    ]
  ],
  [
    "refund",
    "Billing",
    [
      "history",
      "refund",
      "refundApi"
    ],
    null,
    [
      "Ask about a refund",
      "Use the refund option in Help & Feedback when it is available for your account. Otherwise contact support. A support message does not approve or execute a refund.",
      "refund|ask about a refund|how to request refund|request a refund|return money"
    ],
    [
      "रिफंड की जानकारी",
      "यदि आपके खाते में Help & Feedback का refund विकल्प उपलब्ध है तो उसे उपयोग करें। नहीं तो सहायता लें। सहायता संदेश से रिफंड स्वीकृत या जारी नहीं होता।",
      "रिफंड कैसे लें|पैसे वापस|रिफंड"
    ],
    [
      "Refund kaise milega",
      "Help & Feedback mein refund option available ho to use karo, warna support se baat karo. Support message se refund approve ya process nahi hota.",
      "refund kaise milega|paisa wapas|refund kaise le"
    ]
  ],
  [
    "bio",
    "Website enquiries",
    [
      "bio",
      "enquiry"
    ],
    "tpl_biostudio_v1",
    [
      "BioStudio customer enquiries",
      "BioStudio is WhatsApp-first. Customers use your configured WhatsApp contact instead of a separate website enquiry inbox. Check that the destination is correct.",
      "biostudio customer enquiries|biostudio enquiries|biostudio inbox|biostudio whatsapp|bio studio whatsapp"
    ],
    [
      "BioStudio में ग्राहक संपर्क",
      "BioStudio में ग्राहक आपके कॉन्फ़िगर किए WhatsApp नंबर से संपर्क करते हैं। अलग वेबसाइट enquiry inbox नहीं है। नंबर सही है या नहीं जांचें।",
      "बायोस्टूडियो पूछताछ|बायोस्टूडियो व्हाट्सऐप"
    ],
    [
      "BioStudio enquiry kahan hai",
      "BioStudio WhatsApp-first hai. Customers configured WhatsApp number par contact karte hain; alag enquiry inbox nahi hai. Number check karo.",
      "biostudio enquiry kahan hai|biostudio whatsapp kaise"
    ]
  ],
  [
    "skill",
    "Website enquiries",
    [
      "skill",
      "enquiry"
    ],
    "tpl_skillbridge_education_v1",
    [
      "SkillBridge customer enquiries",
      "For a SkillBridge website with a supported form, open My Sites and use the available enquiry action. If it is missing or no submissions appear, contact support.",
      "skillbridge customer enquiries|skillbridge enquiries|skillbridge inbox|skillbridge form submissions"
    ],
    [
      "SkillBridge में पूछताछ",
      "समर्थित फॉर्म वाली SkillBridge वेबसाइट के लिए My Sites खोलें और उपलब्ध enquiry विकल्प उपयोग करें। विकल्प या संदेश न मिलें तो सहायता लें।",
      "स्किलब्रिज पूछताछ|स्किलब्रिज फॉर्म"
    ],
    [
      "SkillBridge enquiry kahan hai",
      "Supported form wali SkillBridge website ke liye My Sites mein available enquiry action kholo. Option ya messages na milen to support se baat karo.",
      "skillbridge enquiry kahan hai|skillbridge form kaise"
    ]
  ],
  [
    "human",
    "Getting started",
    [
      "workspace",
      "nav"
    ],
    null,
    [
      "Get help from the BringMyWeb team",
      "Choose Ask a question or send feedback in the support form. You can attach a website if relevant. Check Your support history for the recorded request. Never include passwords, OTPs or card details.",
      "contact support|talk to human|human support|help ticket|get help from the bringmyweb team"
    ],
    [
      "BringMyWeb टीम से सहायता",
      "सहायता फॉर्म में सवाल या फीडबैक विकल्प चुनें। जरूरत हो तो वेबसाइट चुनें। रिकॉर्ड किया अनुरोध support history में देखें। पासवर्ड, OTP या कार्ड जानकारी न भेजें।",
      "मदद चाहिए|सहायता से संपर्क|टीम से बात"
    ],
    [
      "Team se madad",
      "Support form mein question ya feedback option chuno. Zarurat ho to website select karo. Support history mein request dekho. Password, OTP ya card details mat bhejo.",
      "madad chahiye|support se baat|team se baat"
    ]
  ],
  [
    "price",
    "Billing",
    [
      "checkout",
      "publish"
    ],
    null,
    [
      "Check current publishing prices",
      "Open the publishing options for your chosen website and review the current plan, duration and amount before confirming payment. Prices and offers can differ; the support guide cannot quote a live price.",
      "price|pricing|how much does it cost|plan price|website price|check current publishing prices"
    ],
    [
      "पब्लिशिंग की मौजूदा कीमत",
      "अपनी वेबसाइट के publishing विकल्प खोलें और भुगतान से पहले वर्तमान प्लान, अवधि और राशि जांचें। ऑफर अलग हो सकते हैं; यह गाइड लाइव कीमत नहीं बता सकती।",
      "कितने पैसे लगेंगे|वेबसाइट की कीमत|प्लान की कीमत"
    ],
    [
      "Website ka price",
      "Apni website ke publishing options kholo aur payment se pehle current plan, duration aur amount dekho. Offers badal sakte hain; guide live price nahi bata sakti.",
      "kitna paisa lagega|website ka price|plan kitne ka hai"
    ]
  ],
  [
    "renew",
    "Publishing",
    [
      "accessLabel",
      "access"
    ],
    null,
    [
      "Check publishing expiry and renewal",
      "Open My Sites and check the selected website's publishing access. If access has ended, review the available renewal option. Saved website content and publishing access are separate. The guide cannot confirm your expiry date.",
      "renew|renew publishing|check publishing expiry and renewal|website expired|when does my plan expire"
    ],
    [
      "पब्लिशिंग की अवधि और रिन्यूअल",
      "My Sites में चुनी वेबसाइट का access देखें। अवधि खत्म हो तो उपलब्ध renewal विकल्प जांचें। सहेजी वेबसाइट और publishing access अलग हैं। गाइड आपकी समाप्ति तारीख की पुष्टि नहीं कर सकती।",
      "प्लान कब खत्म होगा|रिन्यू कैसे करें|वेबसाइट की अवधि"
    ],
    [
      "Plan renew kaise kare",
      "My Sites mein website ka publishing access dekho. Access khatam ho to available renewal option check karo. Guide tumhari expiry date confirm nahi kar sakti.",
      "plan renew kaise kare|plan kab khatam hoga|website expire"
    ]
  ],
  [
    "trial",
    "Publishing",
    [
      "access",
      "publish"
    ],
    null,
    [
      "Check free trial eligibility",
      "Open the publishing options for your website. A free trial can only be activated if the existing system shows that it is available for your account and website. The guide cannot grant or extend access.",
      "free trial|trial eligibility|check free trial eligibility|how to start trial"
    ],
    [
      "फ्री ट्रायल की पात्रता",
      "वेबसाइट के publishing विकल्प खोलें। फ्री ट्रायल तभी सक्रिय हो सकता है जब मौजूदा सिस्टम आपके खाते और वेबसाइट के लिए उसे उपलब्ध दिखाए। गाइड access दे या बढ़ा नहीं सकती।",
      "फ्री ट्रायल कैसे लें|ट्रायल पात्रता"
    ],
    [
      "Free trial kaise milega",
      "Website ke publishing options kholo. Trial tabhi activate hoga jab existing system account aur website ke liye available dikhaye. Guide access nahi de sakti.",
      "free trial kaise milega|trial kaise start kare"
    ]
  ],
  [
    "cancel",
    "Billing",
    [
      "checkout",
      "history"
    ],
    null,
    [
      "Checkout closed or cancelled",
      "If the checkout was closed or payment was not confirmed, inspect the original order in Billing. Follow its available recovery or cancellation action before starting another payment. Closing checkout is not proof that no payment occurred.",
      "checkout cancelled|checkout closed|cancelled payment|checkout closed or cancelled|cancel payment"
    ],
    [
      "चेकआउट बंद या रद्द हुआ",
      "यदि checkout बंद हुआ या भुगतान की पुष्टि नहीं हुई तो Billing में मूल ऑर्डर जांचें। नया भुगतान शुरू करने से पहले उपलब्ध recovery या cancellation विकल्प अपनाएं। checkout बंद होना भुगतान न होने का प्रमाण नहीं है।",
      "चेकआउट बंद हो गया|पेमेंट रद्द"
    ],
    [
      "Checkout band ho gaya",
      "Billing mein original order check karo. Naya payment shuru karne se pehle available recovery ya cancellation option follow karo. Checkout band hona payment na hone ka proof nahi hai.",
      "checkout band ho gaya|payment cancel ho gaya"
    ]
  ],
  [
    "preview",
    "Editing",
    [
      "editor",
      "publish"
    ],
    null,
    [
      "Preview before publishing",
      "Use the editor's available preview controls to check your draft on the available device views. A preview or draft review does not change the live website. Use the publishing workflow to make a public update.",
      "preview website|preview before publishing|how to preview website|mobile preview"
    ],
    [
      "पब्लिश करने से पहले प्रीव्यू",
      "एडिटर के उपलब्ध प्रीव्यू विकल्पों में ड्राफ्ट जांचें। प्रीव्यू या ड्राफ्ट समीक्षा लाइव वेबसाइट नहीं बदलती। सार्वजनिक अपडेट के लिए publishing प्रक्रिया अपनाएं।",
      "प्रीव्यू कैसे देखें|मोबाइल प्रीव्यू"
    ],
    [
      "Preview kaise dekhe",
      "Editor ke available preview controls mein draft check karo. Preview se live website change nahi hoti; public update ke liye publishing flow use karo.",
      "preview kaise dekhe|mobile preview kaise"
    ]
  ],
  [
    "save",
    "Editing",
    [
      "editor",
      "review"
    ],
    null,
    [
      "Save or recover your draft",
      "Use the editor's save controls and confirm that saving succeeds. If a newer saved draft or a recovery warning is shown, review it before continuing. Do not assume local edits were saved.",
      "save draft|save or recover your draft|save failed|lost changes|draft recovery"
    ],
    [
      "ड्राफ्ट सहेजें या रिकवर करें",
      "एडिटर के save विकल्प उपयोग करें और सफलता की पुष्टि देखें। नया सहेजा ड्राफ्ट या recovery चेतावनी दिखे तो पहले जांचें। स्थानीय बदलाव सहेजे गए हैं ऐसा न मानें।",
      "ड्राफ्ट कैसे सहेजें|सेव नहीं हुआ|बदलाव गायब"
    ],
    [
      "Draft save kaise kare",
      "Editor ke save controls use karo aur success confirm karo. Newer draft ya recovery warning dikhe to pehle review karo. Local changes save hue hain aisa assume mat karo.",
      "draft save kaise kare|save nahi hua|changes gayab"
    ]
  ],
  [
    "image",
    "Editing",
    [
      "editor"
    ],
    null,
    [
      "Upload website photos",
      "Use an available image field in the editor to select a supported image. The editor accepts JPEG, PNG, WebP and AVIF in its image control. If uploading fails, keep your draft and contact support. Do not assume an upload quota.",
      "upload image|upload website photos|upload photo|image upload failed"
    ],
    [
      "वेबसाइट की फोटो अपलोड करें",
      "एडिटर में उपलब्ध image field से समर्थित फोटो चुनें। image control JPEG, PNG, WebP और AVIF स्वीकार करता है। अपलोड असफल हो तो ड्राफ्ट सुरक्षित रखें और सहायता लें। सीमा का अनुमान न लगाएं।",
      "फोटो कैसे अपलोड करें|फोटो अपलोड नहीं हो रही"
    ],
    [
      "Photo upload kaise kare",
      "Editor ke available image field mein supported photo chuno. JPEG, PNG, WebP aur AVIF image control mein accepted hain. Upload fail ho to draft rakho aur support lo.",
      "photo upload kaise kare|image upload nahi ho raha"
    ]
  ],
  [
    "status",
    "Billing",
    [
      "payments",
      "history"
    ],
    null,
    [
      "Understand payment and refund status",
      "Check the transaction in Billing. A pending payment, a captured payment awaiting publication, and a verified refund are different states. Do not infer one state from another; contact support if the record is unclear.",
      "payment status|refund status|understand payment and refund status|check transaction status"
    ],
    [
      "भुगतान और रिफंड की स्थिति",
      "Billing में लेनदेन देखें। लंबित भुगतान, publishing की प्रतीक्षा में प्राप्त भुगतान और सत्यापित रिफंड अलग स्थितियां हैं। अस्पष्ट रिकॉर्ड पर सहायता लें।",
      "पेमेंट स्टेटस|रिफंड स्टेटस|भुगतान की स्थिति"
    ],
    [
      "Payment status kaise dekhe",
      "Billing mein transaction dekho. Pending payment, publication ke liye pending captured payment aur verified refund alag states hain. Record unclear ho to support lo.",
      "payment status kaise dekhe|refund status kaise dekhe"
    ]
  ]
];
export const KNOWLEDGE_ARTICLES=Object.freeze(rows.map(([id,category,sources,packageId,en,hi,hinglish])=>{
 const translations=Object.freeze(Object.fromEntries([en,hi,hinglish].map(([title,body,aliases],i)=>[LOCALES[i],Object.freeze({title,body,aliases:Object.freeze(aliases.split("|"))})])));
 return Object.freeze({id,category,revision:1,state:"release_seed",packageId,sources:Object.freeze(sources.map(key=>Object.freeze({commit:KNOWLEDGE_SOURCE_COMMIT,path:SOURCE_PATHS[key]}))),translations});
}));
