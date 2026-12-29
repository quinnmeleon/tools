'use strict';

window.parkBridge = (() => {
  const token = new URLSearchParams(location.search).get('park');
  if (window.parent === window || !/^[0-9a-f]{32}$/.test(token || '')) return null;
  const channel = 'odd-things-v1';
  const origin = location.protocol === 'file:' ? 'null' : location.origin;
  const target = origin === 'null' ? '*' : origin;
  let connected = false;
  function send(type, payload = {}) {
    parent.postMessage({ channel, token, type, ...payload }, target);
  }

  return {
    connect(importFile, sourceButtons) {
      if (connected) return;
      connected = true;
      addEventListener('message', async event => {
        const message = event.data;
        if (event.source !== parent || event.origin !== origin || message?.channel !== channel ||
            message.token !== token || message.type !== 'load' || !(message.file instanceof File)) return;
        let ok = false;
        try { ok = (await importFile(message.file)) !== false; } catch {}
        send('loaded', { ok });
      });
      document.addEventListener('change', event => {
        if (event.target.matches('input[type=file]') && event.target.files[0]) {
          send('source', { name: event.target.files[0].name });
        }
      }, true);
      addEventListener('drop', event => {
        if (event.dataTransfer.files[0]) send('source', { name: event.dataTransfer.files[0].name });
      }, true);
      document.addEventListener('click', event => {
        if (sourceButtons && event.target.closest(sourceButtons)) send('source');
      }, true);
      send('ready');
    },
    offer(filename, blob) {
      if (!(blob instanceof Blob) || !blob.size) return false;
      send('result', { filename, blob });
      return true;
    }
  };
})();
