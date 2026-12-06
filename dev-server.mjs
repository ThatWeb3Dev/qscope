// Local dev server: serves public/ and routes /api/* to the same handlers Vercel runs.
// Usage: npm run dev   (add QSCOPE_MOCK=1 to work offline with fixture data)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';

// Load .env without extra dependencies (works on any Node 18+).
if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const PORT = Number(process.env.PORT || 3000);
const ROOT = join(process.cwd(), 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.woff2': 'font/woff2', '.txt': 'text/plain' };

createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5).replace(/[^a-z-]/g, '');
      const mod = await import(`./api/${name}.js`);
      const out = await mod.GET(new Request(url));
      res.writeHead(out.status, Object.fromEntries(out.headers));
      return res.end(await out.text());
    }
    const path = normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^(\.\.[/\\])+/, '');
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch (e) {
    const status = e.code === 'ENOENT' || e.code === 'ERR_MODULE_NOT_FOUND' ? 404 : 500;
    console.error(`[qscope] ${req.url} → ${status}: ${e.message}`);
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(status, { 'content-type': 'application/json' });
      const hint = /does not provide an export|SyntaxError/.test(e.message) ? ' (code was updated: stop the server with Ctrl+C and run npm run dev again)' : '';
      return res.end(JSON.stringify({ ok: false, error: `Dev server: ${e.message}${hint}` }));
    }
    res.writeHead(status, { 'content-type': 'text/plain' });
    res.end(String(e.message));
  }
}).listen(PORT, () => console.log(`Qscope on http://localhost:${PORT}`));
