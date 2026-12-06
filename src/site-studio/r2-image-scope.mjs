// Object URLs belong to a single mounted private preview, never a shared cache.
export function createR2ImageScope({createUrl = blob => URL.createObjectURL(blob), revokeUrl = url => URL.revokeObjectURL(url)} = {}) {
  let current = null;
  function close() { current?.dispose(); }
  function begin() {
    close();
    const controller = new AbortController();
    const urls = new Set();
    const lease = {
      signal: controller.signal,
      isCurrent: () => current === lease && !controller.signal.aborted,
      add(blob) {
        if (!lease.isCurrent()) throw Error('Image preview has changed.');
        if (!(blob instanceof Blob)) throw Error('Invalid image preview.');
        const url = createUrl(blob);
        urls.add(url);
        return url;
      },
      dispose() {
        if (current === lease) current = null;
        controller.abort();
        for (const url of urls) revokeUrl(url);
        urls.clear();
      }
    };
    current = lease;
    return lease;
  }
  return {begin, close};
}

// Resolve serially to bound memory and avoid a burst of private GET requests.
// Partial results are never returned. A stale lease cannot allocate new URLs.
export async function resolveScopedR2Images({lease, assetIds, readImage}) {
  try {
    const ids = [...new Set(assetIds)];
    if (ids.length > 100) throw Error('Too many website images.');
    const entries = [];
    for (const assetId of ids) {
      if (!lease.isCurrent()) throw Error('Image preview has changed.');
      const blob = await readImage(assetId, lease.signal);
      entries.push([assetId, lease.add(blob)]);
    }
    if (!lease.isCurrent()) throw Error('Image preview has changed.');
    return Object.fromEntries(entries);
  } catch (error) {
    lease.dispose();
    throw error;
  }
}
