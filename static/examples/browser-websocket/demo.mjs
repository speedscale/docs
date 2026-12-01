import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const port = Number(process.env.PORT || 8080);
const regression = process.env.REGRESSION === '1';
const label = process.env.RENAME === '1' ? 'Check availability' : 'Check stock';

const page = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Stock demo</title></head>
<body>
  <h1>Stock demo</h1>
  <button type="button">${label}</button>
  <p role="status"></p>
  <script>
    document.querySelector('button').addEventListener('click', async () => {
      const response = await fetch('/api/stock');
      const { status } = await response.json();
      document.querySelector('[role="status"]').textContent = status;
    });
  </script>
</body>
</html>`;

const server = createServer((request, response) => {
  switch (request.url) {
    case '/':
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(page);
      break;
    case '/api/stock':
      response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify({ status: regression ? 'Sold out' : 'In stock' }));
      break;
    default:
      response.writeHead(404).end();
  }
});

const sockets = new WebSocketServer({ server, path: '/ws' });
sockets.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'welcome' }));
  socket.on('message', (message) => {
    socket.send(JSON.stringify({ type: 'echo', text: regression ? 'changed' : message.toString() }));
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Stock demo listening on port ${port}`);
});
