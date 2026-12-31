/** Entry for HTTP, on this computer only. The checks are for web pages: a page in a browser can reach this address. */
import { createServer as createWebServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createMcpHandler } from '@modelcontextprotocol/server';
import { openLog } from './log.ts';
import type { Log, Why } from './log.ts';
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
  /** Null for a request that can't hold a call. An older client sends one each time it connects. */
  why: Why | null;
}

/**
 * Whole values are compared, never parts of them. Every browser sends an Origin with a POST, and no web page
 * has a reason to call this server. The one origin that may pass is the server's own address.
 */
export function closedFor(k: Knock, port: number): Closed | null {
  const own = [`${HOST}:${port}`, `localhost:${port}`];
  if (k.host === undefined || !own.includes(k.host.toLowerCase()))
    return { status: 403, say: 'This host name isn’t allowed.', why: 'wrong host' };
  if (k.origin !== undefined && !own.some((o) => k.origin === `http://${o}`))
    return { status: 403, say: 'Web pages can’t use this server.', why: 'wrong origin' };
  if (k.path !== PATH) return { status: 404, say: `The address is ${PATH}.`, why: 'wrong request' };
  return k.method === 'POST' ? null : { status: 405, say: 'Only POST is allowed.', why: null };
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
  const web = createWebServer({ requestTimeout: 10_000 }, (req, res) => {
    const started = performance.now();
    let hasLine = false;
    const once: Log = (line) => {
      log(line);
      hasLine = true;
    };
    /** Every refusal leaves a line, also when the SDK says no before the gate in server.ts sees the call. */
    const refused = (why: Why) => {
      if (!hasLine)
        once({
          time: new Date().toISOString(),
          tool: null,
          number: null,
          outcome: 'refused',
          why,
          ms: Math.round((performance.now() - started) * 10) / 10,
        });
    };
    serve(req, res, once, refused).catch(() => {
      try {
        refused('server error');
      } catch {
        // The log can't be written. There is no answer either.
      }
      if (res.headersSent) res.destroy();
      else answer(res, 500, 'Something went wrong in this server.');
    });
  });
  async function serve(
    req: IncomingMessage,
    res: ServerResponse,
    once: Log,
    refused: (why: Why) => void,
  ) {
    const address = web.address(),
      own = typeof address === 'object' && address !== null ? address.port : port;
    const closed = closedFor(
      { method: req.method, path: req.url, host: req.headers.host, origin: req.headers.origin },
      own,
    );
    if (closed) {
      if (closed.why) refused(closed.why);
      answer(res, closed.status, closed.say);
      return;
    }
    // A caller that hangs up halfway counts as a wrong request too.
    const body = await bodyOf(req).catch(() => null);
    if (body === null) {
      refused('wrong request');
      answer(res, 413, `A request can have ${MOST_BYTES} bytes at most.`);
      return;
    }
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers))
      if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
    // One handler for each request, so it's known whether this request has its line.
    const handler = createMcpHandler(() => createServer(once), {
      responseMode: 'json',
      maxSubscriptions: 0,
      logger: {},
    });
    // This "fetch" is the SDK's handler in this program. Nothing leaves the computer here.
    const reply = await handler.fetch(
        new Request(`http://${HOST}:${own}${PATH}`, { method: 'POST', headers, body }),
      ),
      text = await reply.text();
    if (reply.status >= 400) refused(reply.status >= 500 ? 'server error' : 'wrong request');
    res.writeHead(reply.status, Object.fromEntries(reply.headers));
    res.end(text);
  }
  return new Promise((done, fail) => {
    web.once('error', fail);
    web.listen(port, HOST, () => done(web));
  });
}

/** Starts, or says in one sentence why it can't. */
async function start(): Promise<{ say: string } | { refuse: string }> {
  const settings = readSettings(process.env, process.argv.slice(2));
  if ('refuse' in settings) return settings;
  const log = openLog(settings.log);
  if ('refuse' in log) return log;
  try {
    await listen(settings.port, log);
  } catch (e) {
    const inUse = e instanceof Error && 'code' in e && e.code === 'EADDRINUSE';
    return {
      refuse: `Port ${settings.port} on this computer ${inUse ? 'is in use' : 'can’t be used'}. Set FHIR_MCP_PORT to another number and start again.`,
    };
  }
  return {
    say: `Four questions, made-up records. Listening at http://${HOST}:${settings.port}${PATH}, on this computer only. The log is ${settings.log}`,
  };
}
if (import.meta.main) {
  const it = await start();
  if ('refuse' in it) process.exitCode = 1;
  process.stderr.write(`${'refuse' in it ? it.refuse : it.say}\n`);
}
