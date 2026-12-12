import React from "react";
import {createRoot} from "react-dom/client";
import Skill from "../../src/site-studio/packages/skillbridge-education/Template.jsx";
import starter from "../../src/site-studio/packages/skillbridge-education/default-data.json";
import {getUniversalFormLibraryDefinition} from "../../src/site-studio/forms/universal-form-library.js";
const doc=structuredClone(starter),form=getUniversalFormLibraryDefinition("contact-form");
doc.sections.push({id:"sec_fixture_form",type:"universal_form",enabled:true,props:{formConfig:form}});
const stats=window.previewFixture={legacy:0,structured:0,local:0};
createRoot(document.getElementById("root")).render(<Skill document={doc} preview={true} customerTest={true} onCustomerTest={()=>stats.local++} onSubmitEnquiry={async()=>{stats.legacy++;throw Error("Preview called enquiry write");}} onSubmitUnifiedForm={async()=>{stats.structured++;throw Error("Preview called structured write");}}/>);
