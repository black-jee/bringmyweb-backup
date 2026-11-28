const DEFAULT_LIMIT = 2;

export function createPreviewPreparationQueue(limit = DEFAULT_LIMIT) {
  const concurrency = Number.isInteger(limit) && limit > 0 ? limit : DEFAULT_LIMIT;
  const pending = [];
  let activeCount = 0;

  const drain = () => {
    while (activeCount < concurrency && pending.length > 0) {
      const entry = pending.shift();
      if (entry.cancelled) continue;
      entry.started = true;
      activeCount += 1;
      Promise.resolve()
        .then(entry.task)
        .catch(() => {})
        .finally(() => {
          activeCount -= 1;
          drain();
        });
    }
  };

  return {
    schedule(task) {
      if (typeof task !== "function") throw new TypeError("Preview preparation task must be a function.");
      const entry = { task, cancelled: false, started: false };
      pending.push(entry);
      drain();
      return () => {
        if (entry.started || entry.cancelled) return;
        entry.cancelled = true;
        const index = pending.indexOf(entry);
        if (index !== -1) pending.splice(index, 1);
      };
    }
  };
}

export const templatePreviewPreparationQueue = createPreviewPreparationQueue(2);
