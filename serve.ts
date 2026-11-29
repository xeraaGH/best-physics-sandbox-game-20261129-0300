// serve.ts — tiny static dev server for play-testing RUNTUH locally.
// Serves the repo root so /game/ loads with its ES modules. Run:
//   node serve.ts [port]     (default 8080)
// Foreground only; the exec tool backgrounds it when needed.

import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const port = Number(process.argv[2] ?? 8080);

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain',
};

const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  let file = join(root, path === '/' ? 'game/index.html' : path);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found: ' + path);
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});

server.listen(port, () => {
  console.log(`RUNTUH dev server on http://localhost:${port}/game/`);
  console.log(`Shots: http://localhost:${port}/game/?shot=collapse&seed=1`);
});
