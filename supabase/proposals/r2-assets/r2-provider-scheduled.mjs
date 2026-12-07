import proof from './r2-provider-proof.mjs';
const RECEIPT = '__bringmyweb_validation__/20261207-provider-proof/result.json';
export default {
  fetch() { return new Response('Not found', {status:404}); },
  async scheduled(event, env) {
    const start = Number(env.PROOF_START_AT), end = Number(env.PROOF_EXPIRES_AT);
    const now = Date.now();
    if (env.PROOF_ENABLED !== 'true' || event.cron !== env.PROOF_CRON || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end <= start || end-start > 900000 || !Number.isSafeInteger(event.scheduledTime) || event.scheduledTime < start || event.scheduledTime >= end || now < start || now >= end) return;
    if (await env.ASSETS.head(RECEIPT)) return;
    const response = await proof.fetch(new Request('https://proof.invalid/run-once',{method:'POST'}),env);
    const result = await response.json();
    if (result.code === 'already_run') return;
    await env.ASSETS.put(RECEIPT,JSON.stringify({status:response.status,scheduledTime:event.scheduledTime,...result}),{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:'application/json'}});
  }
};
