import assert from 'node:assert/strict';

const [url = 'ws://localhost:8080/ws'] = process.argv.slice(2);
const socket = new WebSocket(url);
const messages = [];
const timeout = setTimeout(() => {
  console.error('WebSocket exchange did not complete within 5 seconds');
  process.exit(1);
}, 5_000);

try {
  const closeCode = await new Promise((resolve, reject) => {
    socket.addEventListener('error', () => reject(new Error(`WebSocket failed for ${url}`)));
    socket.addEventListener('message', ({ data }) => {
      messages.push(JSON.parse(data));
      if (messages.length === 1) socket.send('check');
      if (messages.length === 2) socket.close(1000, 'done');
    });
    socket.addEventListener('close', ({ code }) => resolve(code), { once: true });
  });

  assert.deepEqual(messages, [
    { type: 'welcome' },
    { type: 'echo', text: 'check' },
  ]);
  assert.equal(closeCode, 1000);
  console.log(`Received ${messages.map(({ type }) => type).join(' and ')}, closed with ${closeCode}`);
} finally {
  clearTimeout(timeout);
}
