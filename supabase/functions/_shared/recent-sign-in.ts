// Call only AFTER Auth getUser(token) has authenticated this exact token.
// Do not use iat, token refresh, anonymous, recovery or MFA alone as sign-in.
const INTERACTIVE = new Set(['oauth', 'password', 'otp', 'magiclink', 'sso/saml']);
export function hasRecentInteractiveSignIn(token: string, userId: string, nowSeconds = Math.floor(Date.now()/1000)): boolean {
  try {
    if (!Number.isSafeInteger(nowSeconds) || !userId) return false;
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) return false;
    const payload = parts[1].replace(/-/g,'+').replace(/_/g,'/');
    const decoded = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length/4)*4,'=')));
    if (decoded.sub !== userId || decoded.role !== 'authenticated' || decoded.is_anonymous !== false || typeof decoded.session_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded.session_id) || !Array.isArray(decoded.amr)) return false;
    return decoded.amr.some((entry: unknown) => {
      if (!entry || typeof entry !== 'object') return false;
      const {method,timestamp}=entry as {method?:unknown,timestamp?:unknown};
      return typeof method==='string' && INTERACTIVE.has(method) && typeof timestamp==='number' && Number.isSafeInteger(timestamp) && timestamp>0 && timestamp<=nowSeconds+60 && timestamp>=nowSeconds-600;
    });
  } catch { return false; }
}
