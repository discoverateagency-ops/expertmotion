import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const mime = {
  '.html':'text/html; charset=utf-8', '.js':'application/javascript', '.css':'text/css', '.woff2':'font/woff2',
  '.png':'image/png', '.svg':'image/svg+xml', '.ico':'image/x-icon', '.xml':'application/xml', '.txt':'text/plain; charset=utf-8',
  '.json':'application/json', '.webmanifest':'application/manifest+json', '.mp4':'video/mp4', '.mp3':'audio/mpeg',
  '.m4a':'audio/mp4', '.webp':'image/webp', '.avif':'image/avif', '.vtt':'text/vtt',
};

export async function preview(directory, port = 4173, useWorker = true) {
  const root = resolve(directory);
  const handler = useWorker ? (await import(pathToFileURL(resolve(root, '_worker.js')).href)).default : null;
  const assets = {
    async fetch(request) {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);
      const filename = resolve(root, `.${path.endsWith('/') ? `${path}index.html` : path}`);
      if (!filename.startsWith(root + sep) || path === '/_worker.js' || path.startsWith('/_worker.js/')) return new Response(null, {status:404});
      try {
        const body = await readFile(filename);
        const type = mime[extname(filename)] ?? 'application/octet-stream';
        return new Response(body, {headers:{'Content-Type':type,'Cache-Control':path.startsWith('/assets/') ? 'public, max-age=600' : 'no-cache'}});
      } catch {
        return new Response(await readFile(resolve(root, '404.html')), {status:404,headers:{'Content-Type':mime['.html']}});
      }
    },
  };
  const server = createServer(async (req, res) => {
    try {
      const request = new Request(`http://127.0.0.1:${server.address().port}${req.url}`, {method:req.method});
      const response = handler ? await handler.fetch(request, {ASSETS:assets}) : await assets.fetch(request);
      const headers = Object.fromEntries(response.headers);
      let bytes = Buffer.from(await response.arrayBuffer());
      if (/^(text\/|application\/(?:javascript|json|xml)|image\/svg)/.test(headers['content-type'] ?? '') && req.headers['accept-encoding']?.includes('gzip')) {
        bytes = gzipSync(bytes);
        headers['content-encoding'] = 'gzip';
        headers.vary = 'Accept-Encoding';
      }
      res.writeHead(response.status, headers);
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise((done, reject) => server.listen(port, '127.0.0.1', done).once('error', reject));
  return { server, url: `http://127.0.0.1:${server.address().port}` };
}

if (process.argv[1]?.endsWith('preview.mjs')) {
  const instance = await preview(process.argv[2] ?? 'dist', Number(process.argv[3] ?? 4173), process.argv[4] !== 'baseline');
  console.log(instance.url);
}
