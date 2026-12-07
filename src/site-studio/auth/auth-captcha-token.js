// One-use in-memory challenge token; never persist or log it.
export function createAuthCaptchaSlot(now = Date.now) {
  let current = null;
  return {
    clear() { current = null; },
    store(scope, token) {
      current = null;
      if (typeof token === "string" && token.length > 0 && token.length <= 2048 && token.trim() === token) current = { scope, token, expiresAt: now() + 240000 };
      return current !== null;
    },
    take(scope) {
      const value = current; current = null;
      if (!value || value.scope !== scope || now() >= value.expiresAt) return null;
      return value.token;
    }
  };
}
