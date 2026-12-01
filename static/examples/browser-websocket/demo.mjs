import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const port = Number(process.env.PORT || 8080);
const regression = process.env.REGRESSION === '1';

// The page at / answers readiness checks; the WebSocket endpoint is /ws.
const server = createServer((request, response) => {
  if (request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/plain' });
    response.end('WebSocket demo: connect to /ws\n');
    return;
  }
  response.writeHead(404).end();
});

const sockets = new WebSocketServer({ server, path: '/ws' });
sockets.on('connection', (socket) => {
  socket.send(JSON.stringify({ type: 'welcome' }));
  socket.on('message', (message) => {
    socket.send(JSON.stringify({ type: 'echo', text: regression ? 'changed' : message.toString() }));
  });
});

server.listen(port, '0.0.0.0', () => {
  console.log(`WebSocket demo listening on port ${port}`);
});
