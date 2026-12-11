import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadJson } from '../src/resources.js';

test('un recurso opcional tolera un error HTTP, de conexión o de JSON', async (t) => {
  t.mock.method(console, 'warn', () => {});
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url === 'missing') return new Response(null, { status: 404 });
    if (url === 'offline') throw new TypeError('Sin conexión');
    if (url === 'broken') return new Response('{');
    return Response.json({ ok: true });
  });

  for (const url of ['missing', 'offline', 'broken']) {
    assert.equal(await loadJson(url, { optional: true }), undefined);
  }
  await assert.rejects(loadJson('missing'), /404/);
  await assert.rejects(loadJson('offline'), /Sin conexión/);
  await assert.rejects(loadJson('broken'), SyntaxError);
  assert.deepEqual(await loadJson('valid', { optional: true }), { ok: true });
});

test('la descarga informa del progreso y conserva el UTF-8 dividido entre bloques', async (t) => {
  const contents = new TextEncoder().encode('{"calle":"Cañón"}');
  const updates = [];
  t.mock.method(globalThis, 'fetch', async () => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(contents.subarray(0, 13));
      controller.enqueue(contents.subarray(13));
      controller.close();
    },
  }), { headers: { 'Content-Length': String(contents.length) } }));
  assert.deepEqual(await loadJson('mapa', { onProgress: (progress) => updates.push(progress) }), { calle: 'Cañón' });
  assert.ok(updates[0] > 0 && updates[0] < updates[1] && updates[1] < 1);
  assert.equal(updates[2], 1);
});

test('si WebGL no está disponible, el arranque muestra el error en pantalla', async (t) => {
  const status = { textContent: 'Cargando Cartagena…' };
  globalThis.document = {
    getElementById: () => status,
    createElementNS: () => ({ style: {}, addEventListener() {}, getContext: () => null }),
  };
  t.after(() => { delete globalThis.document; });
  t.mock.method(console, 'error', () => {});

  await import('../src/main.js');
  assert.match(status.textContent, /No se pudo iniciar WebGL/);
});
