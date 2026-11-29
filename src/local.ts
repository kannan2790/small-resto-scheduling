// Local / CI server: the same handler as the cloud function, on a plain Node HTTP server.
import { createServer } from 'node:http';
import { app } from './app.js';

const port = Number(process.env.PORT ?? 8080);
createServer((req, res) => void app(req, res)).listen(port, () => {
  console.log(`small-resto-scheduling listening on http://localhost:${port} (env=${process.env.APP_ENV ?? 'local'})`);
});
