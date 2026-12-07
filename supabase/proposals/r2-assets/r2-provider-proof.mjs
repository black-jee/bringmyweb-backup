// Isolated provider proof. Never bind this script to a customer/Production bucket.
const ROOT = '__bringmyweb_validation__/20261207-provider-proof/';
const LOCK = ROOT + 'once';
const PATH = '/run-once';
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply = (status, body) => Response.json(body,{status,headers});
const bytes = new Uint8Array([66,77,87]);
const condition = {onlyIf:{etagDoesNotMatch:'*'}};
const marker = {httpMetadata:{contentType:'application/octet-stream'},customMetadata:{r2FenceClaim:'synthetic-proof'}};
const isMarker = object => object?.size === 0 && object.httpMetadata?.contentType === 'application/octet-stream' && object.customMetadata?.r2FenceClaim === 'synthetic-proof';
export default {async fetch(request, env) {
  if (request.method !== 'POST' || new URL(request.url).pathname !== PATH || request.body !== null || request.headers.has('Origin')) return reply(404,{code:'not_found'});
  const expiry = Number(env.PROOF_EXPIRES_AT);
  if (!Number.isSafeInteger(expiry) || Date.now() >= expiry || expiry - Date.now() > 900000 || env.PROOF_ENABLED !== 'true') return reply(404,{code:'closed'});
  const bucket = env.ASSETS;
  try {
    // The lock is never removed by the worker. One invocation can write fixture keys.
    if (!await bucket.put(LOCK,bytes,condition)) return reply(409,{code:'already_run'});
    const keys = ['duplicate','marker-first','write-first','race-1','race-2','race-3'].map(s=>ROOT+s);
    const results = {};
    // Never replace an existing fixture unexpectedly. Fail closed for reused namespace.
    for (const key of keys) if (await bucket.head(key)) return reply(409,{code:'fixture_exists'});
    const dupe = await Promise.allSettled([bucket.put(keys[0],bytes,condition),bucket.put(keys[0],bytes,condition)]);
    results.singleConditionalWinner = dupe.every(r=>r.status==='fulfilled') && dupe.filter(r=>r.value!==null).length===1 && (await bucket.head(keys[0]))?.size===bytes.length;
    await bucket.put(keys[1],new Uint8Array(0),marker);
    results.markerFirst = await bucket.put(keys[1],bytes,condition)===null && isMarker(await bucket.head(keys[1]));
    const first = await bucket.put(keys[2],bytes,condition);
    await bucket.put(keys[2],new Uint8Array(0),marker);
    results.writeFirst = !!first && isMarker(await bucket.head(keys[2])) && await bucket.put(keys[2],bytes,condition)===null;
    for (let i=3;i<keys.length;i++) {
      const key=keys[i];
      const pair=await Promise.allSettled([bucket.put(key,bytes,condition),bucket.put(key,new Uint8Array(0),marker)]);
      results['race'+(i-2)] = pair.every(r=>r.status==='fulfilled') && !!pair[1].value && isMarker(await bucket.head(key)) && await bucket.put(key,bytes,condition)===null;
    }
    const ok=Object.values(results).every(v=>v===true);
    // Leave fixtures for independent provider verification. Operator cleans only these exact synthetic keys after expiry/disable.
    return reply(ok?200:500,{code:ok?'proof_passed':'proof_failed',results});
  } catch {return reply(503,{code:'proof_uncertain'});}
}};
