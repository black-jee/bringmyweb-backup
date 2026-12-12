import React,{useState} from "react";
import {ArrowRight,Check,Monitor,Smartphone,Menu} from "lucide-react";
import {CustomerPreviewContext} from "./CustomerPreviewLink.jsx";
import {guidedQuestions,guidedAnswerValid,guidedPalettes} from "./guided-studio.js";
export default function GuidedStudio({manifest,document,display,Renderer,device,onDevice,onAnswer,onPalette,onDone,onSave,canSave,status,busy,error}){
 const packageId=manifest.packageId;
 const questions=guidedQuestions(packageId,document,manifest),palettes=guidedPalettes(packageId);
 const [step,setStep]=useState(0),[touched,setTouched]=useState({}),[chosen,setChosen]=useState("");
 const q=questions[step],styleStep=step===questions.length,finished=step>questions.length,total=questions.length+1;
 const value=q&&(touched[q.id]||q.value!==q.starter?q.value:"");
 const next=()=>{if(!busy&&(styleStep||q&&guidedAnswerValid(packageId,q,value)))setStep(s=>Math.min(s+1,total));};
 const stop=event=>{event.preventDefault();event.stopPropagation();};
 const stopLink=event=>{if(event.target.closest?.("a"))stop(event);};
 return <main className="guided-studio" data-theme="light">
  <header className="guided-header"><strong>Studio.</strong><span>Guided experience</span><div className="guided-devices" aria-label="Preview size"><button type="button" aria-label="Desktop canvas" aria-pressed={device==="desktop"} onClick={()=>onDevice("desktop")}><Monitor size={17}/></button><button type="button" aria-label="Mobile canvas" aria-pressed={device==="mobile"} onClick={()=>onDevice("mobile")}><Smartphone size={17}/></button></div></header>
  <div className="guided-layout">
   <section className="guided-preview" aria-label="Live website preview"><div className="guided-preview-scroll" data-device={device}><div className="guided-preview-site" onClickCapture={stop} onSubmitCapture={stop} onAuxClickCapture={stop} onContextMenuCapture={stopLink} onDragStartCapture={stopLink}><CustomerPreviewContext.Provider value={true}>{Renderer?<Renderer document={display.document} preview assetUrls={display.assetUrls}/>:<p>Website preview unavailable.</p>}</CustomerPreviewContext.Provider></div></div><small>Live draft preview · Sample images are illustrative</small></section>
   <section className="guided-question" aria-label="Website setup">
    <div className="guided-kicker"><span>{finished?"SETUP COMPLETE":"GETTING STARTED · "+(step+1)+" OF "+total}</span><button type="button" disabled={busy} onClick={onDone}>{finished?"Open editor":"Skip setup"}</button></div>
    {!finished&&<div className="guided-progress" aria-label={"Step "+(step+1)+" of "+total}>{Array.from({length:total},(_,i)=><span key={i} data-active={i<=step}/>)}</div>}
    {q?<><h1>{q.title}</h1><p>{q.prompt}</p><label className="guided-input-label" htmlFor="guided-answer">{q.id==="name"?packageId==="tpl_biostudio_v1"?"Business name":"Academy name":q.id==="story"?"Your introduction":packageId==="tpl_biostudio_v1"?"WhatsApp number":"Contact number"}</label>{q.id==="story"?<textarea id="guided-answer" rows={4} maxLength={q.max} disabled={busy} value={value} placeholder={q.placeholder} onChange={event=>{setTouched(t=>({...t,[q.id]:true}));onAnswer(q.id,event.target.value);}}/>:<input id="guided-answer" type={q.id==="contact"?"tel":"text"} maxLength={q.max} disabled={busy} value={value} placeholder={q.placeholder} onChange={event=>{setTouched(t=>({...t,[q.id]:true}));onAnswer(q.id,event.target.value);}}/>}</>:styleStep?<><h1>Give it your personality.</h1><p>Choose a feeling for your website.</p><div className="guided-palettes">{palettes.map(p=><button type="button" key={p.id} aria-pressed={(chosen||document.metadata?.theme?.preset)===p.id} disabled={busy} onClick={()=>{setChosen(p.id);onPalette(p.id);}}><span style={{background:p.background,color:p.foreground}}>Aa</span>{p.label}</button>)}</div><small>Keep your current look or choose a new one.</small></>:<><Check className="guided-complete-icon" size={35}/><h1>Your website is taking shape.</h1><p>Continue personalizing your {packageId==="tpl_biostudio_v1"?"products":"courses"}, images and website content in Studio.</p></>}
    {error&&<p role="alert" className="guided-error">{error}</p>}
    <button className="guided-primary" type="button" disabled={busy||(!finished&&!styleStep&&(!q||!guidedAnswerValid(packageId,q,value)))} onClick={finished?onDone:next}>{finished?"Open editor":styleStep?"Finish setup":"Continue"}<ArrowRight size={17}/></button>
    {step>0&&!finished&&<button className="guided-back" type="button" disabled={busy} onClick={()=>setStep(s=>s-1)}>Back</button>}
    <footer className="guided-save"><span role="status">{status}</span><button type="button" disabled={!canSave||busy} onClick={onSave}>Save draft</button></footer>
   </section>
  </div>
 </main>;
}
