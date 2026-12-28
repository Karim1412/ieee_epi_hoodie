// Dependency-free preview limited to loopback and the public parts of this project.
import { createServer } from 'node:http';
import { access, readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const release = process.argv.includes('--dist');
const root = fileURLToPath(new URL(release ? '../dist/' : '../', import.meta.url));
const port = Number(process.env.PORT || 8080);
const mime = {
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary',
};

try {
  await access(join(root, 'index.html'));
} catch {
  console.error(release ? 'Run npm run build first.' : 'Extract the full project before starting.');
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const end = (code, message) => {
    res.writeHead(code, { 'Content-Type': 'text/plain' });
    res.end(message);
  };
  if (!['GET', 'HEAD'].includes(req.method)) return end(405, 'Method not allowed');
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const relative = path === '/' ? 'index.html' : path.slice(1);
    const file = resolve(root, relative);
    const type = mime[extname(file)];
    const allowed =
      /^(index\.html$|(?:assets|src|vendor|models)\/)/.test(relative) ||
      (release && /^(?:ascent-[a-f0-9]+\.(js|css)|THREE-LICENSE\.txt)$/.test(relative));
    if (
      !allowed ||
      !type ||
      !file.startsWith(resolve(root) + sep) ||
      relative.includes('..') ||
      relative.includes('\\')
    ) {
      return end(404, 'Not found');
    }
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    end(404, 'Not found');
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && !process.env.PORT) server.listen(0, '127.0.0.1');
  else {
    console.error(error.message);
    process.exitCode = 1;
  }
});
server.on('listening', () => {
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log(`Ascent • ${release ? 'release' : 'source'}\n${url}\nPress Ctrl+C to stop.`);
  if (process.argv.includes('--open')) {
    const [command, ...args] =
      process.platform === 'win32'
        ? ['rundll32.exe', 'url.dll,FileProtocolHandler', url]
        : [process.platform === 'darwin' ? 'open' : 'xdg-open', url];
    const open = spawn(command, args, { stdio: 'ignore', detached: true });
    open.on('error', () => console.log('Open the address printed above in your browser.'));
    open.unref();
  }
});
server.listen(port, '127.0.0.1');
