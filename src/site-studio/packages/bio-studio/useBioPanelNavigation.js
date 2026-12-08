import {useEffect,useRef,useState,useCallback} from "react";
// Subpanels own same-URL history entries. Workspace history ignores same-screen
// pops; Back moves one level without resetting the shared editor document.
export function useBioPanelNavigation(enabled){
 const [panel,setPanel]=useState(""),[crop,setCrop]=useState(null);
 const state=useRef({panel:"",crop:null}),pending=useRef(null);
 state.current={panel,crop};
 const navigate=useCallback(next=>{if(!enabled||!next||state.current.crop||state.current.panel===next)return;window.history.pushState({...window.history.state,bioPanel:next,bioCrop:false},"",window.location.href);state.current.panel=next;setPanel(next);},[enabled]);
 const back=useCallback(()=>{if(window.history.state?.bioPanel||window.history.state?.bioCrop)window.history.back();else setPanel("");},[]);
 const finish=useCallback(file=>{const resolve=pending.current;pending.current=null;state.current.crop=null;setCrop(null);resolve?.(file);if(window.history.state?.bioCrop)window.history.back();},[]);
 const requestCrop=useCallback((file,ratio)=>{
   if(!enabled)return Promise.resolve(file);
   if(pending.current)return Promise.resolve(null);
   if(!["image/jpeg","image/png","image/webp","image/avif"].includes(file.type)||file.size<1||file.size>20*1024*1024)return Promise.reject(new Error("Choose a JPG, PNG, WebP or AVIF photo up to 20 MB."));
   return new Promise(resolve=>{pending.current=resolve;const next={file,ratio};state.current.crop=next;window.history.pushState({...window.history.state,bioPanel:state.current.panel,bioCrop:true},"",window.location.href);setCrop(next);});
 },[enabled]);
 useEffect(()=>{if(!enabled)return;const pop=()=>{if(pending.current){const resolve=pending.current;pending.current=null;state.current.crop=null;setCrop(null);resolve(null);}const next=typeof window.history.state?.bioPanel==="string"?window.history.state.bioPanel:"";state.current.panel=next;setPanel(next);if(window.history.state?.bioCrop)window.history.replaceState({...window.history.state,bioCrop:false},"",window.location.href);};window.addEventListener("popstate",pop);return()=>{window.removeEventListener("popstate",pop);pending.current?.(null);pending.current=null;};},[enabled]);
 return {panel,crop,navigate,back,finish,requestCrop};
}
