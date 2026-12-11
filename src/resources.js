export async function loadJson(url, { optional = false, onProgress, estimatedBytes } = {}) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bytes = !response.headers.get('Content-Encoding') && Number(response.headers.get('Content-Length'));
    const size = bytes || estimatedBytes;
    if (onProgress && size && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const chunks = [];
      let received = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        chunks.push(decoder.decode(value, { stream: true }));
        onProgress(Math.min(0.99, received / size));
      }
      chunks.push(decoder.decode());
      const result = JSON.parse(chunks.join(''));
      onProgress(1);
      return result;
    }
    return await response.json();
  } catch (cause) {
    if (!optional) throw cause;
    console.warn(`No se pudo cargar ${url}.`, cause);
    return undefined;
  }
}
