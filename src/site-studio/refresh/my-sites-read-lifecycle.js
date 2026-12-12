// My Sites read lifecycle only: cancel superseded reads, never mutate records.
export function createLatestSiteRead(){
 let current=null;
 const close=()=>{const old=current;current=null;old?.abort();};
 return {close,begin(){close();const controller=new AbortController();current=controller;return {controller,isCurrent:()=>current===controller,finish(){if(current===controller){current=null;return true;}return false;}};}};
}
export async function mapSiteReads(items,limit,signal,read){
 const results=new Array(items.length);let cursor=0;
 async function worker(){while(!signal.aborted&&cursor<items.length){const i=cursor++;results[i]=await read(items[i]);}}
 await Promise.all(Array.from({length:Math.min(limit,items.length)},()=>worker()));
 if(signal.aborted)throw new Error("Website list request expired.");
 return results;
}
// The existing draft adapter has no AbortSignal parameter. Bound UI/cache
// waiting without modifying the shared transport or granting new access.
export async function withSitePreviewDeadline(read,ms=12000){
 let timer;
 try{return await Promise.race([Promise.resolve().then(read),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("Website preview took too long.")),ms);})]);}
 finally{clearTimeout(timer);}
}

// The inbox has its own website selection, independent of the last edited draft.
export function workspaceHistoryProject(screen,activeProjectId,inboxProjectId){
 return screen==="inbox"?inboxProjectId||null:activeProjectId||null;
}

// Failed reads are not evidence that the customer has no saved websites.
export function siteListSummary(totalSites,listUnavailable=false){
 if(listUnavailable&&totalSites===0)return "Your website list could not be loaded.";
 return totalSites===0?"Your online presence starts here.":totalSites+" "+(totalSites===1?"website":"websites");
}
