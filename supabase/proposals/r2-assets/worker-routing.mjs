const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const ROUTE = new RegExp('^/v1/(assets|public-assets)/(' + UUID + ')/(ast_[A-Za-z0-9_-]{4,64})$');
const reply = (status, code) => Response.json({code}, {status, headers: {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
function allowedOrigin(origin, config) {
  if (!origin || typeof config !== 'string') return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === 'https:' && parsed.origin === origin && config.split(',').map(s => s.trim()).includes(origin);
  } catch { return false; }
}
function withCors(response, origin) {
  const headers = new Headers(response.headers);
  headers.set('Vary', 'Origin');
  if (origin) headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Cache-Control', 'private, no-store, max-age=0');
  return new Response(response.body, {status:response.status, headers});
}
export async function routeR2Request(request, env, handlers) {
  const match = new URL(request.url).pathname.match(ROUTE);
  const origin = request.headers.get('Origin');
  const allowed = allowedOrigin(origin, env.R2_ALLOWED_ORIGINS);
  const finish = response => withCors(response, allowed ? origin : null);
  if (!match) return finish(reply(404,'not_found'));
  if (origin !== null && !allowed) return finish(reply(403,'origin_not_allowed'));
  const [, lane, projectId, assetId] = match;
  const method = request.method === 'OPTIONS' ? request.headers.get('Access-Control-Request-Method') : request.method;
  const upload = lane === 'assets' && method === 'PUT';
  const ownerRead = lane === 'assets' && method === 'GET';
  const publicRead = lane === 'public-assets' && method === 'GET';
  if (!upload && !ownerRead && !publicRead) return finish(reply(404,'not_found'));
  const enabled = upload ? env.R2_UPLOAD_ENABLED : ownerRead ? env.R2_OWNER_READ_ENABLED : env.R2_PUBLIC_READ_ENABLED;
  if (enabled !== 'true') return finish(reply(503,'r2_route_not_released'));
  if (request.method === 'OPTIONS') {
    if (!allowed) return finish(reply(403,'origin_not_allowed'));
    const requested = (request.headers.get('Access-Control-Request-Headers') || '').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
    const permitted = upload ? ['authorization','content-type'] : ownerRead ? ['authorization'] : [];
    if (requested.some(h=>!permitted.includes(h))) return finish(reply(403,'header_not_allowed'));
    const headers = {'Access-Control-Allow-Methods':method,'Access-Control-Max-Age':'60'};
    if (permitted.length) headers['Access-Control-Allow-Headers'] = permitted.join(', ');
    return finish(new Response(null,{status:204,headers}));
  }
  const token = request.headers.get('Authorization')?.match(/^Bearer ([-A-Za-z0-9_]+\.[-A-Za-z0-9_]+\.[-A-Za-z0-9_]+)$/)?.[1];
  if (!publicRead && (!token || token.length>8192)) return finish(reply(401,'authentication_required'));
  if (publicRead && request.headers.has('Authorization')) return finish(reply(400,'unexpected_authorization'));
  try {
    const result = upload ? await handlers.upload(request,projectId,assetId,token) : await handlers.read(projectId,assetId,publicRead ? null : token);
    return finish(result);
  } catch { return finish(reply(503,'storage_unavailable')); }
}
