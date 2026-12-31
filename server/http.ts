/** Entry for HTTP, on this computer only. The checks are for web pages: a page in a browser can reach this address. */
import { createServer as createWebServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { openLog } from './log.ts';
import type { Log } from './log.ts';
import { createServer } from './server.ts';
import { readSettings } from './settings.ts';

export const HOST = '127.0.0.1';
export const PATH = '/mcp';
export const MOST_BYTES = 64 * 1024;

export interface Knock {
  method: string | undefined;
  path: string | undefined;
  host: string | undefined;
  origin: string | undefined;
}
interface Closed {
  status: 403 | 404 | 405;
  say: string;
  log?: 'wrong host' | 'wrong origin';
}

/**
 * Whole values are compared, never parts of them. Every browser sends an Origin with a POST, and no web page
 * has a reason to call this server. The one origin that may pass is the server's own address.
 */
export function closedFor(k: Knock, port: number): Closed | null {
  const own = [`${HOST}:${port}`, `localhost:${port}`];
  if (k.host === undefined || !own.includes(k.host.toLowerCase()))
    return { status: 403, say: 'This host name isn’t allowed.', log: 'wrong host' };
  if (k.origin !== undefined && !own.some((o) => k.origin === `http://${o}`))
    return { status: 403, say: 'Web pages can’t use this server.', log: 'wrong origin' };
  if (k.path !== PATH) return { status: 404, say: `The address is ${PATH}.` };
  return k.method === 'POST' ? null : { status: 405, say: 'Only POST is allowed.' };
}

function answer(res: ServerResponse, status: number, say: string) {
  res.writeHead(status, {
    'content-type': 'application/json',
    ...(status === 405 ? { allow: 'POST' } : {}),
    ...(status === 413 ? { connection: 'close' } : {}),
  });
  res.end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: say }, id: null }));
}

/** Null when it's longer than a question to this server can be. */
async function bodyOf(req: IncomingMessage): Promise<string | null> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req as AsyncIterable<Buffer>) {
    size += part.length;
    if (size > MOST_BYTES) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

export function listen(port: number, log: Log): Promise<Server> {
  const handler = createMcpHandler(() => createServer(log), {
    responseMode: 'json',
    maxSubscriptions: 0,
    logger: {},
  });
  const web = createWebServer({ requestTimeout: 10_000 }, (req, res) => {
    serve(req, res).catch(() => {
      if (res.headersSent) res.destroy();
      else answer(res, 500, 'Something went wrong in this server.');
    });
  });
  async function serve(req: IncomingMessage, res: ServerResponse) {
    const started = performance.now(),
      address = web.address(),
      own = typeof address === 'object' && address !== null ? address.port : port;
    const closed = closedFor(
      { method: req.method, path: req.url, host: req.headers.host, origin: req.headers.origin },
      own,
    );
    if (closed) {
      if (closed.log)
        log({
          time: new Date().toISOString(),
          tool: null,
          number: null,
          outcome: 'refused',
          why: closed.log,
          ms: Math.round((performance.now() - started) * 10) / 10,
        });
      answer(res, closed.status, closed.say);
      return;
    }
    const body = await bodyOf(req);
    if (body === null) {
      answer(res, 413, `A request can have ${MOST_BYTES} bytes at most.`);
      return;
    }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers))
      if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    // This "fetch" is the SDK's handler in this program. Nothing leaves the computer here.
    const reply = await handler.fetch(
      new Request(`http://${HOST}:${own}${PATH}`, { method: 'POST', headers, body }),
    );
    res.writeHead(reply.status, Object.fromEntries(reply.headers));
    res.end(await reply.text());
  }
  return new Promise((done, fail) => {
    web.once('error', fail);
    web.listen(port, HOST, () => done(web));
  });
}

if (import.meta.main) {
  const settings = readSettings(process.env, process.argv.slice(2));
  if ('refuse' in settings) {
    process.stderr.write(`${settings.refuse}\n`);
    process.exitCode = 1;
  } else {
    await listen(settings.port, openLog(settings.log));
    process.stderr.write(
      `Four questions, made-up records. Listening at http://${HOST}:${settings.port}${PATH}, on this computer only. The log is ${settings.log}\n`,
    );
  }
}
