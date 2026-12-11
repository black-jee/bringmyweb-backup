import {useEffect,useState} from "react";
import {loadRefundApi} from "./refund-api.js";
export function useRefundApi(client){
 const [resolved,setResolved]=useState(null);
 useEffect(()=>{let active=true;setResolved(null);loadRefundApi(client,{deployment:import.meta.env.VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT,url:import.meta.env.VITE_SUPABASE_URL,flag:import.meta.env.VITE_FINANCE_V2_REFUNDS_ENABLED}).then(api=>{if(active)setResolved({client,api});});return()=>{active=false;};},[client]);
 return resolved?.client===client?resolved.api:null;
}
