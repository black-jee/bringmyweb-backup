/**
 * Bound the initial auth-session restore so a stalled browser storage/auth lock
 * cannot leave Site Studio on its workspace loading screen forever.
 */
export async function restoreAuthSession(getSession, { timeoutMs = 12000 } = {}) {
  let timeoutId;
  try {
    return await Promise.race([
      Promise.resolve().then(getSession),
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          const error = new Error("Restoring the sign-in session timed out.");
          error.name = "AuthSessionTimeoutError";
          reject(error);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
}
