const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_RETRIES = 2;

/** Parse large JSON strings away from the rendering thread when module workers exist. */
export function parseJson(text, { useWorker = false, signal, workerUrl = new URL('./json-worker.js', import.meta.url) } = {}) {
  if (!useWorker || typeof Worker === 'undefined') return Promise.resolve().then(() => JSON.parse(text));

  return new Promise((resolve, reject) => {
    let worker;
    try {
      worker = new Worker(workerUrl, { type: 'module' });
    } catch {
      // Older browsers and file-based previews may not support module workers.
      try { resolve(JSON.parse(text)); } catch (error) { reject(error); }
      return;
    }
    const finish = (callback, value) => {
      signal?.removeEventListener('abort', abort);
      worker.terminate();
      callback(value);
    };
    const abort = () => finish(reject, signal.reason ?? new DOMException('La carga se canceló.', 'AbortError'));
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener('abort', abort, { once: true });
    worker.onmessage = ({ data }) => {
      if (data?.ok) finish(resolve, data.value);
      else {
        // A worker parse error is deterministic; preserve its useful SyntaxError.
        finish(reject, new SyntaxError(data?.error || 'JSON no válido'));
      }
    };
    worker.onerror = () => {
      // Worker runtime errors should not prevent the app from starting.
      try { finish(resolve, JSON.parse(text)); } catch (error) { finish(reject, error); }
    };
    worker.postMessage(text);
  });
}

function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    const cleanup = () => signal?.removeEventListener('abort', abort);
    const timer = setTimeout(() => { cleanup(); resolve(); }, ms);
    const abort = () => {
      clearTimeout(timer);
      cleanup();
      reject(signal.reason ?? new DOMException('La carga se canceló.', 'AbortError'));
    };
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
  });
}

function isAbort(error) {
  return error?.name === 'AbortError';
}

async function fetchAttempt(url, { timeoutMs, signal, fetchOptions }, consume) {
  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort(signal.reason);
  if (signal?.aborted) abortFromCaller();
  else signal?.addEventListener('abort', abortFromCaller, { once: true });

  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      const error = new Error(`Tiempo de espera agotado al cargar ${url}.`);
      error.name = 'TimeoutError';
      reject(error);
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      (async () => consume(await fetch(url, { ...fetchOptions, signal: controller.signal }), controller.signal))(),
      timeout,
    ]);
  } catch (error) {
    if (timedOut) {
      const timeoutError = new Error(`Tiempo de espera agotado al cargar ${url}.`);
      timeoutError.name = 'TimeoutError';
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortFromCaller);
  }
}

/** Download JSON with bounded timeouts, retries, optional offline-safe resources and progress. */
export async function loadJson(url, {
  optional = false,
  onProgress,
  estimatedBytes,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  retries = DEFAULT_RETRIES,
  retryDelayMs = 300,
  signal,
  useWorker = false,
  fetchOptions = {},
} = {}) {
  const attempts = Math.max(1, Math.floor(retries) + 1);
  try {
    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        if (signal?.aborted) throw signal.reason ?? new DOMException('La carga se canceló.', 'AbortError');
        return await fetchAttempt(url, { timeoutMs, signal, fetchOptions }, async (response, attemptSignal) => {
          if (!response.ok) {
            const error = new Error(`HTTP ${response.status}`);
            error.status = response.status;
            throw error;
          }

          const length = Number(response.headers.get('Content-Length'));
          const size = !response.headers.get('Content-Encoding') && length > 0 ? length : estimatedBytes;
          let text;
          if (response.body && onProgress && size) {
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            const chunks = [];
            let received = 0;
            try {
              for (;;) {
                if (signal?.aborted) throw signal.reason ?? new DOMException('La carga se canceló.', 'AbortError');
                const { done, value } = await reader.read();
                if (done) break;
                received += value.byteLength;
                chunks.push(decoder.decode(value, { stream: true }));
                const fraction = Math.min(0.99, received / size);
                onProgress((attempt + fraction) / attempts);
              }
              chunks.push(decoder.decode());
              text = chunks.join('');
            } catch (error) {
              await reader.cancel().catch(() => {});
              throw error;
            }
          } else {
            text = await response.text();
            if (onProgress) onProgress((attempt + 0.99) / attempts);
          }
          const result = await parseJson(text, { useWorker, signal: attemptSignal });
          onProgress?.(1);
          return result;
        });
      } catch (error) {
        if (signal?.aborted || isAbort(error) || attempt === attempts - 1) throw error;
        // Permanent HTTP errors cannot improve through retries.
        if (error.status && error.status < 500 && error.status !== 429) throw error;
        await delay(retryDelayMs * (2 ** attempt), signal);
      }
    }
  } catch (cause) {
    if (!optional) throw cause;
    console.warn(`No se pudo cargar ${url}.`, cause);
    return undefined;
  }
}
