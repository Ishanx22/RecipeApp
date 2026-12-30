import { ProviderError } from "./provider.js";
export function disconnectSignal(res) {
  const c = new AbortController();
  res.once("close", () => {
    if (!res.writableFinished) c.abort();
  });
  return c.signal;
}
// Each subscriber owns its cancellation. The last departure cancels upstream.
export function subscribe(entry, signal) {
  entry.count++;
  return new Promise((resolve, reject) => {
    let done = false;
    function finish(callback, value) {
      if (done) return;
      done = true;
      signal?.removeEventListener("abort", cancel);
      if (--entry.count === 0 && !entry.finished) entry.controller.abort();
      callback(value);
    }
    function cancel() {
      finish(reject, new ProviderError("Request cancelled", 499));
    }
    entry.promise.then(
      (value) => finish(resolve, value),
      (err) => finish(reject, err),
    );
    if (signal?.aborted) cancel();
    else signal?.addEventListener("abort", cancel, { once: true });
  });
}
