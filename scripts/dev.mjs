import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 5173);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('PORT must be an integer from 0 to 65535 (0 selects an available port).');
}
const root = new URL('../dist/', import.meta.url);
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
]);
// Publish the actual game scripts and art, not a manually maintained list of
// individual NPCs and badges. Only regular files of known types are exposed.
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (entry.isFile() && /^[a-z0-9-]+\.js$/i.test(entry.name)) {
    files.set('/' + entry.name, [entry.name, 'text/javascript; charset=utf-8']);
  }
}
async function registerAssets(relative = 'assets/') {
  for (const entry of await readdir(new URL(relative, root), { withFileTypes: true })) {
    if (!/^[a-z0-9_.-]+$/i.test(entry.name)) continue;
    const name = relative + entry.name;
    if (entry.isDirectory()) await registerAssets(name + '/');
    else if (entry.isFile() && /\.webp$/i.test(entry.name)) files.set('/' + name, [name, 'image/webp']);
    else if (entry.isFile() && /\.png$/i.test(entry.name)) files.set('/' + name, [name, 'image/png']);
  }
}
await registerAssets();
const server = http.createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const entry = files.get(new URL(req.url || '/', 'http://localhost').pathname);
  if (!entry) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  try {
    const [name, type] = entry;
    const body = await readFile(fileURLToPath(new URL(name, root)));
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Unable to read file');
  }
});
server.on('error', e => { console.error(e.message); process.exitCode = 1; });
server.listen(port, host, () => console.log('Farkle development server: http://' + host + ':' + server.address().port));
