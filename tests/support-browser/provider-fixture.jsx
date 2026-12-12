import React from "react";import {createRoot} from "react-dom/client";
import CustomerHelpGuide from "../../src/site-studio/intelligent-support/CustomerHelpGuide.jsx";
import {KNOWLEDGE_VERSION} from "../../src/site-studio/intelligent-support/knowledge-catalogue.js";
window.calls=[];window.pending=[];
const client={rpc:async(name,args)=>{window.calls.push({name,args});return {data:true}},functions:{invoke:(name,args)=>{window.calls.push({name,args});return new Promise(resolve=>window.pending.push(()=>resolve({data:{route:"provider",answer:{kind:"verified_guidance",locale:args.body.locale,version:KNOWLEDGE_VERSION,articleId:"edit",revision:1}}})))}}};
function App(){const [project,setProject]=React.useState("");return <><button onClick={()=>setProject("another-site")}>Switch website</button><CustomerHelpGuide initialProjectId={project} client={client} onContact={()=>{}} onHistory={()=>{}}/></>}
createRoot(document.getElementById("root")).render(<App/>);
