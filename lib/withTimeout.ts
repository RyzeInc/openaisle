/** Something took too long. Usually there's no signal. */
export class TimeoutError extends Error {
  name = "TimeoutError";
}

/**
 * Gives up waiting after a while. Without signal our database never answers and
 * never fails either, so a screen that waits for it would be stuck.
 */
export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError("No answer in time")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
