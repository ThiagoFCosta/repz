// Servidor estático sem dependências para os HTMLs de referência (npm run reference → http://localhost:5174/reference/).
// Eles também abrem com duplo clique (file://); o servidor só existe para navegadores que bloqueiam fontes em file://.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url)); // design-system/ (inclui fonts/ e assets/)
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const PORTA = Number(process.env.PORT ?? 5174);

createServer(async (req, res) => {
  const caminho = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (caminho === '/' || caminho === '/reference') return res.writeHead(302, { location: '/reference/' }).end();
  const relativo = (caminho.endsWith('/') ? caminho + 'index.html' : caminho).replace(/^\/+/, '');
  const arquivo = normalize(join(RAIZ, relativo));
  if (!arquivo.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep)) return res.writeHead(403).end();
  try {
    const corpo = await readFile(arquivo);
    res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' }).end(corpo);
  } catch {
    res.writeHead(404).end('não encontrado');
  }
}).listen(PORTA, () => console.log(`Referência visual: http://localhost:${PORTA}/reference/  (Ctrl+C para sair)`));
