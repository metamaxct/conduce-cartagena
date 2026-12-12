self.onmessage = ({ data }) => {
  try {
    self.postMessage({ ok: true, value: JSON.parse(data) });
  } catch (error) {
    self.postMessage({ ok: false, error: error?.message || 'JSON no válido' });
  }
};
