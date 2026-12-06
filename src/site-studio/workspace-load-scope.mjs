// A website navigation owns its draft request and image lease from the start.
// Request currency is independent of image lease disposal on read failures.
export function createWorkspaceLoadScope(imageScope) {
  let current = null;
  function close() {
    const pending = current?.pending === true;
    current = null;
    imageScope.close();
    return pending;
  }
  function begin() {
    close();
    const lease = imageScope.begin();
    const request = {
      lease,
      pending: true,
      isCurrent: () => current === request,
      finish() {
        if (current !== request) return false;
        request.pending = false;
        return true;
      },
      cancel() {
        if (current === request) close();
      }
    };
    current = request;
    return request;
  }
  return {begin, close, isPending: () => current?.pending === true};
}
