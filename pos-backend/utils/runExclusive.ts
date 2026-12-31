const tails = new Map<string, Promise<unknown>>();

/**
 * Runs tasks with the same key one after another; different keys run in parallel.
 * In-memory, so it only holds while the backend is a single process (it is: one Railway instance).
 * With more instances this needs a database lock.
 */
export function runExclusive<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = tails.get(key) ?? Promise.resolve();
  const run = previous.then(task, task);
  const tail = run.catch(() => undefined).then(() => {
    if (tails.get(key) === tail) tails.delete(key);
  });
  tails.set(key, tail);
  return run;
}
