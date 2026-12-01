import { protocol } from 'electron';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { extname, join, normalize, sep } from 'node:path';

export const APP_ORIGIN = 'app://nailcue';

/**
 * Origin of a URL as "scheme://host". Node's `URL.origin` returns "null" for custom schemes
 * such as `app:` (Chromium's "standard" scheme registration does not apply to Node), so it
 * must not be used to compare against APP_ORIGIN.
 */
export function originOf(url: string | undefined): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}`;
  } catch {
    return '';
  }
}

/** Must run before app 'ready'. */
export function registerPrivilegedScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'app',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
    },
  ]);
}

const MIME: Record<string, string> = {
  '.wasm': 'application/wasm',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.task': 'application/octet-stream',
};

/** Serves only files below `root` (the built Angular output). */
export function registerAppProtocol(root: string): void {
  const base = normalize(root);
  protocol.handle('app', (request) => {
    const url = new URL(request.url);
    if (url.host !== 'nailcue') return new Response('Forbidden', { status: 403 });
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const target = normalize(join(base, rel));
    if (target !== base && !target.startsWith(base + sep)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (!existsSync(target) || !statSync(target).isFile()) {
      return new Response('Not found', { status: 404 });
    }
    const headers = new Headers({
      'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
      'content-length': String(statSync(target).size),
    });
    const body = Readable.toWeb(createReadStream(target)) as ReadableStream;
    return new Response(body, { status: 200, headers });
  });
}
