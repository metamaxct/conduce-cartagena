export async function loadJson(url, { optional = false } = {}) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (cause) {
    if (!optional) throw cause;
    console.warn(`No se pudo cargar ${url}.`, cause);
    return undefined;
  }
}
