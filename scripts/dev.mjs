import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const host = '127.0.0.1';
const port = Number(process.env.PORT || 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer from 1 to 65535.');
}
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ...['retry','dawn','smith','luck'].map(id=>['/assets/badges/'+id+'.webp',['assets/badges/'+id+'.webp','image/webp']]),
  ['/assets/bramfield-atlas.webp', ['assets/bramfield-atlas.webp', 'image/webp']],
  ...['oswin','toby','edmund','marta','elsie','felix'].map(id=>['/assets/characters/'+id+'.webp', ['assets/characters/'+id+'.webp', 'image/webp']]),
  ...['oswin','toby','edmund','marta','elsie','felix'].map(id=>['/assets/characters/reactions/'+id+'-concerned.webp', ['assets/characters/reactions/'+id+'-concerned.webp', 'image/webp']]),
  ['/assets/bramfield-tavern.webp', ['assets/bramfield-tavern.webp', 'image/webp']],
  ...['village','tavern','shop','tavern-wide','shop-wide'].flatMap(place=>['dawn','day','dusk','night'].map(time=>['/assets/scenes/'+place+'-'+time+'.webp',['assets/scenes/'+place+'-'+time+'.webp','image/webp']])),
  ['/economy.js', ['economy.js', 'text/javascript; charset=utf-8']],
  ['/world.js', ['world.js', 'text/javascript; charset=utf-8']],
  ['/core.js', ['core.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/rules.js', ['rules.js', 'text/javascript; charset=utf-8']],
  ['/ai.js', ['ai.js', 'text/javascript; charset=utf-8']],
  ['/dialogue.js', ['dialogue.js', 'text/javascript; charset=utf-8']],
  ['/game.js', ['game.js', 'text/javascript; charset=utf-8']],
]);
const root = new URL('../dist/', import.meta.url);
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
server.listen(port, host, () => console.log('Farkle development server: http://' + host + ':' + port));
