// Commercial Test Mode history contract: do not infer payments, refunds, or live access.
function isUuid(v){return typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v)}

function isMinor(v){return Number.isSafeInteger(v)&&v>0}

function isDate(v){return typeof v==="string"&&Number.isFinite(Date.parse(v))}

function maskOnly(v,max){return typeof v==="string"&&v.length<=max&&/^[A-Za-z0-9_-]*…[A-Za-z0-9_-]*$/.test(v)?v:null}

export function historyCursor(row){return {p_before_created_at:row.order_created_at,p_before_order_id:row.order_id,p_before_lane:row.source_lane}}

export function historyKey(row){return row.source_lane+":"+row.order_id}

export function validateHistoryPage(data,projectId=null,limit=25){
 if(!Array.isArray(data)||data.length>limit||(projectId!==null&&!isUuid(projectId)))throw Error("history_contract_invalid");
 const keys=new Set();
 return data.map(row=>{
  if(!row||!isUuid(row.project_id)||!isUuid(row.order_id)||(projectId&&row.project_id!==projectId)||
   !["test_base","test_upgrade","legacy_publishing","commercial_upgrade"].includes(row.source_lane)||
   row.order_kind!==(["test_upgrade","commercial_upgrade"].includes(row.source_lane)?"upgrade":"publishing")||
   !["paid","historical_recorded_paid","failed","checking_payment","awaiting_payment","preparing","payment_review","refund_review","captured_pending_fulfillment"].includes(row.payment_status)||
   !["pending","requesting","provider_unknown","created","reserved","paid","failed"].includes(row.order_status)||
   row.currency!=="INR"||!isMinor(row.quoted_amount_minor)||
   !Number.isInteger(row.duration_days)||row.duration_days<=0||row.duration_days>365||
   !isDate(row.order_created_at)||typeof row.is_current_billing_order!=="boolean"||
   !["frozen_settlement","verified_current_billing","unavailable"].includes(row.period_source)||
   ![null,"open","closed"].includes(row.refund_review_status)||
   !Number.isInteger(row.capture_count)||row.capture_count<0||
   ![null,"standard","personal","introductory","flex","exceptional","monthly","upgrade"].includes(row.price_reason)||
   ((row.source_lane==="commercial_upgrade")!==(row.price_reason==="upgrade"))||
   (row.source_lane==="commercial_upgrade"&&(![90,365].includes(row.duration_days)||row.plan_id!==(row.duration_days===90?"commercial_test_90d":"commercial_test_365d")||row.quoted_amount_minor>10000000))||
   (row.price_reason==="flex"&&(row.source_lane!=="test_base"||row.plan_id!=="commercial_test_flex"||row.duration_days>30||row.quoted_amount_minor<1000*row.duration_days||row.quoted_amount_minor>10000*row.duration_days||row.quoted_amount_minor%row.duration_days!==0))||
   (row.plan_id==="commercial_test_flex"&&row.price_reason!=="flex")||
   (row.price_reason==="monthly"&&(row.source_lane!=="test_base"||row.plan_id!=="commercial_test_monthly"||row.duration_days!==30||row.quoted_amount_minor<1000||row.quoted_amount_minor>10000000))||
   (row.plan_id==="commercial_test_monthly"&&row.price_reason!=="monthly")||
   (row.price_reason==="exceptional"&&(row.source_lane!=="test_base"||![90,365].includes(row.duration_days)||row.plan_id!==(row.duration_days===90?"commercial_test_90d":"commercial_test_365d")||row.quoted_amount_minor<5000||row.quoted_amount_minor>10000000)))throw Error("history_contract_invalid");
  for(const field of ["captured_amount_minor","recorded_paid_amount_minor"]){
   if(row[field]!==null&&(!isMinor(row[field])||row[field]!==row.quoted_amount_minor))throw Error("history_amount_invalid");
  }
  for(const field of ["fulfilled_at","purchased_starts_at","purchased_expires_at","first_verified_event_at"]){
   if(row[field]!==null&&!isDate(row[field]))throw Error("history_date_invalid");
  }
  if(row.period_source==="unavailable"?(row.purchased_starts_at!==null||row.purchased_expires_at!==null):(!row.purchased_starts_at||!row.purchased_expires_at||Date.parse(row.purchased_starts_at)>=Date.parse(row.purchased_expires_at)))throw Error("history_period_invalid");
  if(row.payment_status==="paid"&&(row.captured_amount_minor===null||row.recorded_paid_amount_minor===null||!row.fulfilled_at||row.capture_count!==1))throw Error("history_paid_invalid");
  if(row.payment_status==="captured_pending_fulfillment"&&(row.capture_count!==1||row.fulfilled_at!==null||row.recorded_paid_amount_minor!==null))throw Error("history_capture_invalid");
  if(row.payment_status==="historical_recorded_paid"&&(row.source_lane!=="legacy_publishing"||row.recorded_paid_amount_minor===null))throw Error("history_legacy_invalid");
  const key=historyKey(row);if(keys.has(key))throw Error("history_duplicate");keys.add(key);
  return {...row,receipt_reference:maskOnly(row.receipt_reference,13),provider_order_reference_masked:maskOnly(row.provider_order_reference_masked,12),provider_payment_reference_masked:maskOnly(row.provider_payment_reference_masked,11)};
 });
}

export function historyPresentation(row){
 const labels={paid:"Paid / verified",historical_recorded_paid:"Historical recorded payment",failed:"Order closed / failed",checking_payment:"Checking payment",awaiting_payment:"Awaiting payment",preparing:"Preparing checkout",payment_review:"Payment review required",refund_review:"Refund review",captured_pending_fulfillment:row.source_lane==="commercial_upgrade"?"Captured · upgrade pending":"Captured · publication pending"};
 const recovery=row.source_lane==="test_base"&&["awaiting_payment","checking_payment","captured_pending_fulfillment","payment_review"].includes(row.payment_status)&&["requesting","provider_unknown","created","paid"].includes(row.order_status);
 return {status:labels[row.payment_status],term:(row.order_kind==="upgrade"?"Upgrade · ":row.price_reason==="flex"?"Flex Publish · ":row.price_reason==="monthly"?"Monthly · ":"")+row.duration_days+(row.duration_days===1?" day":" days"),showPeriod:row.period_source!=="unavailable",recovery,mode:row.source_lane==="legacy_publishing"?"Legacy publishing record · provider mode not established":"Razorpay Test Mode",paidLabel:row.recorded_paid_amount_minor!==null?(row.source_lane==="legacy_publishing"?"Historically recorded amount":"Recorded paid amount"):null,refundLabel:row.refund_review_status==="open"?"Review open — no refund confirmation":row.refund_review_status==="closed"?"Review closed — not proof of refund":row.payment_status==="refund_review"?"Refund status needs review":null};
}

// Bound the read even when a transport does not honor cancellation. Never retry
// automatically or reinterpret a timed-out history read as an empty ledger.
async function readHistory(client,args,timeoutMs){
 const controller=new AbortController();let timer;
 try{
  const query=client.rpc("get_my_commercial_test_billing_history",args);
  const request=typeof query?.abortSignal==="function"?query.abortSignal(controller.signal):query;
  return await Promise.race([Promise.resolve(request),new Promise((_,reject)=>{
   timer=setTimeout(()=>{reject(Error("history_unavailable"));controller.abort();},timeoutMs);
  })]);
 }finally{clearTimeout(timer);}
}
export async function fetchHistoryPage(client,projectId,cursor=null,limit=25,timeoutMs=12000){
 if(projectId!==null&&!isUuid(projectId))throw Error("history_project_invalid");
 if(!Number.isInteger(limit)||limit<1||limit>100)throw Error("history_page_size_invalid");
 if(cursor!==null&&(!isDate(cursor.p_before_created_at)||!isUuid(cursor.p_before_order_id)||!["test_base","test_upgrade","legacy_publishing","commercial_upgrade"].includes(cursor.p_before_lane)))throw Error("history_cursor_invalid");
 const {data,error}=await readHistory(client,{p_project_id:projectId,p_limit:limit,...(cursor?{p_before_created_at:cursor.p_before_created_at,p_before_order_id:cursor.p_before_order_id,p_before_lane:cursor.p_before_lane}:{})},timeoutMs);
 if(error)throw Error("history_unavailable");
 const rows=validateHistoryPage(data,projectId,limit);
 if(cursor&&rows.some(r=>r.order_id===cursor.p_before_order_id&&r.source_lane===cursor.p_before_lane))throw Error("history_cursor_repeated");
 return {rows,next:rows.length===limit?historyCursor(rows[rows.length-1]):null};
}
