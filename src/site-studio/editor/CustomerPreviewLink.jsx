import React,{createContext,useContext} from "react";
export const CustomerPreviewContext=createContext(false);
export function CustomerPreviewLink({href,target,download,ping,...props}){
 const isolated=useContext(CustomerPreviewContext);
 return isolated?<a {...props} href="#" data-flow-destination={typeof href==="string"?href:""}/>:<a {...props} href={href} target={target} download={download} ping={ping}/>;
}
