const { createReadStream } = require('node:fs');
const { stat } = require('node:fs/promises');
const { createServer } = require('node:http');
const { extname, join, resolve, sep } = require('node:path');

const mimeTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.glb', 'model/gltf-binary'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.mp4', 'video/mp4'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.webmanifest', 'application/manifest+json'],
  ['.webp', 'image/webp'],
  ['.woff2', 'font/woff2']
]);

function sendFile(request, response, filePath, fileInfo) {
  const contentType = mimeTypes.get(extname(filePath).toLowerCase()) || 'application/octet-stream';
  const baseHeaders = {
    'Accept-Ranges': 'bytes',
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff'
  };
  const range = request.headers.range;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) {
      response.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${fileInfo.size}` });
      response.end();
      return;
    }

    let start = match[1] ? Number(match[1]) : Math.max(0, fileInfo.size - Number(match[2]));
    let end = match[2] && match[1] ? Number(match[2]) : fileInfo.size - 1;
    if (start >= fileInfo.size || end < start) {
      response.writeHead(416, { ...baseHeaders, 'Content-Range': `bytes */${fileInfo.size}` });
      response.end();
      return;
    }

    end = Math.min(end, fileInfo.size - 1);
    response.writeHead(206, {
      ...baseHeaders,
      'Content-Length': end - start + 1,
      'Content-Range': `bytes ${start}-${end}/${fileInfo.size}`
    });
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    createReadStream(filePath, { start, end }).pipe(response);
    return;
  }

  response.writeHead(200, {
    ...baseHeaders,
    'Content-Length': fileInfo.size,
    'Cache-Control': filePath.includes(`${sep}assets${sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache'
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(filePath).pipe(response);
}

async function resolveWebFile(webRoot, requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://127.0.0.1').pathname);
  } catch {
    return null;
  }
  const relativePath = pathname.replace(/^[/\\]+/, '');
  let filePath = resolve(webRoot, relativePath || 'index.html');
  const rootPrefix = `${webRoot}${sep}`;
  if (filePath !== webRoot && !filePath.startsWith(rootPrefix)) return null;

  try {
    const fileInfo = await stat(filePath);
    if (fileInfo.isFile()) return { filePath, fileInfo };
  } catch (error) {
    if (error.code !== 'ENOENT' && error.code !== 'ENOTDIR') throw error;
  }

  if (extname(pathname)) return null;
  filePath = join(webRoot, 'index.html');
  return { filePath, fileInfo: await stat(filePath) };
}

function createCampusPulseStaticServer(root) {
  const webRoot = resolve(root);
  return createServer(async (request, response) => {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end();
      return;
    }

    try {
      const file = await resolveWebFile(webRoot, request.url || '/');
      if (!file) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('Not found');
        return;
      }
      sendFile(request, response, file.filePath, file.fileInfo);
    } catch (error) {
      console.error('CampusPulse desktop asset server failed to serve a request.', error);
      if (!response.headersSent) response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('CampusPulse could not load this application resource.');
    }
  });
}

module.exports = { createCampusPulseStaticServer };
