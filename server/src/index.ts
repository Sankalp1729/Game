import { createGameServer } from './app.js';

const port = Number(process.env.PORT ?? 3001);
const server = createGameServer({ port });

server.listen().then((boundPort) => {
  console.log(`[Injured & Destroyed] server listening on http://localhost:${boundPort}`);
});

