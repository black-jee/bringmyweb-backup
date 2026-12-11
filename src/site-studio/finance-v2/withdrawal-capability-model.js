// A server-confirmed legacy mode is the only safe fallback in Testing001.
export function withdrawalPresentation({deployment,url,flag,capability}){
 if(deployment!=="preview"||url!=="https://vctyqqzedytovfsayqae.supabase.co")return "legacy";
 if(capability?.target!=="Testing001"||capability.mode!=="test"||capability.payable!==false)return "paused";
 if(capability.withdrawal_mode==="legacy")return "legacy";
 if(capability.withdrawal_mode==="net"&&flag==="true")return "net";
 return "paused";
}
