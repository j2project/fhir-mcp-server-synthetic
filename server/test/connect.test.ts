/** Both ways to connect, with real connections: a second program over standard input and output, and HTTP. */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import net from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import path from 'node:path';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HOST, MOST_BYTES, PATH, closedFor, listen } from '../http.ts';
import type { LogLine } from '../log.ts';
import { readSettings } from '../settings.ts';
import { ERAS, clientOn } from './helpers.ts';
import { outside } from './no-network.ts';

const STDIO = path.resolve(import.meta.dirname, '../stdio.ts'),
  HTTP = path.resolve(import.meta.dirname, '../http.ts'),
  NO_NETWORK = new URL('./no-network.ts', import.meta.url).href;
const folder = mkdtempSync(path.join(tmpdir(), 'fhir-mcp-test-')),
  logFile = path.join(folder, 'calls.log');
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** Starts a file of the server, sends it lines, closes its input and waits until it ends. */
function run(file: string, lines: object[], env: Record<string, string> = {}, args: string[] = []) {
  return new Promise<{ code: number | null; out: string; err: string }>((done) => {
    const child = spawn(process.execPath, [...args, file], {
      env: { ...process.env, FHIR_MCP_LOG: logFile, ...env },
    });
    let out = '',
      err = '';
    child.stdout.on('data', (d: Buffer) => {
      out += d.toString('utf8');
      // Input is closed only after every answer is there. A server that loses its input stops at once.
      if (out.trim().split('\n').length >= lines.length) child.stdin.end();
    });
    child.stderr.on('data', (d: Buffer) => (err += d.toString('utf8')));
    child.stdin.on('error', () => undefined);
    child.on('close', (code) => done({ code, out, err }));
    for (const l of lines) child.stdin.write(`${JSON.stringify(l)}\n`);
    if (lines.length === 0) child.stdin.end();
  });
}
const _meta = {
  'io.modelcontextprotocol/protocolVersion': '2026-07-28',
  'io.modelcontextprotocol/clientInfo': { name: 'test', version: '1' },
  'io.modelcontextprotocol/clientCapabilities': {},
};
const ask = (id: number, method: string, params: object = {}) => ({
  jsonrpc: '2.0',
  id,
  method,
  params: { ...params, _meta },
});
const SUMMARY = { name: 'get_patient_summary', arguments: { patient_number: 'P-1003' } };

describe('over standard input and output', () => {
  it('R13 every line on standard output is a message of the protocol', async () => {
    const { out, err, code } = await run(STDIO, [
      ask(1, 'tools/list'),
      ask(2, 'tools/call', SUMMARY),
      ask(3, 'tools/call', { name: 'update_medication', arguments: {} }),
      ask(4, 'tools/call', { name: 'get_patient_summary', arguments: 'everything' }),
      ask(5, 'resources/read', { uri: 'about://data' }),
    ]);
    const lines = out.trim().split('\n');
    expect(lines).toHaveLength(5);
    const ids = lines.map((l) => {
      const m = JSON.parse(l) as { jsonrpc: string; id: number };
      expect(m.jsonrpc).toBe('2.0');
      return m.id;
    });
    expect(ids.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(err).toContain('Four questions, made-up records.');
    expect(code).toBe(0);
  });

  it.each(ERAS)('R21 serves a client of the %s specification in a second program', async (era) => {
    const client = await clientOn(
      new StdioClientTransport({
        command: process.execPath,
        args: [STDIO],
        env: { FHIR_MCP_LOG: logFile },
        stderr: 'ignore',
      }),
      era,
    );
    expect((await client.listTools()).tools).toHaveLength(4);
    expect(client.getNegotiatedProtocolVersion()).toMatch(era === '2026' ? /^2026/ : /^2025/);
    expect((await client.callTool(SUMMARY)).isError).not.toBe(true);
    await client.close();
  });

  it('R2 R3 works when Node itself forbids it to write anywhere but the log, or to connect', async () => {
    rmSync(logFile, { force: true });
    const { out, err } = await run(STDIO, [ask(1, 'tools/call', SUMMARY)], {}, [
      '--permission',
      '--allow-fs-read=*',
      `--allow-fs-write=${logFile}`,
      '--import',
      NO_NETWORK,
    ]);
    expect(out).toContain('Rosalind Okonjo-Pryce');
    expect(err).not.toContain('BLOCKED');
    expect(readFileSync(logFile, 'utf8').trim().split('\n')).toHaveLength(1);
  });

  it('R3 the block on connections works', async () => {
    // 192.0.2.1 is reserved for examples. Nobody has it.
    await expect(fetch('http://192.0.2.1/')).rejects.toThrow();
    expect(outside).toEqual(['192.0.2.1']);
    outside.length = 0;
  });
});

describe('settings', () => {
  it.each([
    [{ FHIR_BASE_URL: 'https://records.example/fhir' }, [], /never connects.*FHIR_BASE_URL/],
    [{ FHIR_MCP_SERVER: 'x' }, [], /never connects.*FHIR_MCP_SERVER/],
    [{ FHIR_MCP_LOG: 'https://logs.example' }, [], /never connects/],
    [{}, ['https://records.example/fhir'], /never connects/],
    [{}, ['--port', '1'], /takes no arguments/],
    [{ FHIR_MCP_HOST: '0.0.0.0' }, [], /this computer only/],
    [{ FHIR_MCP_PORT: 'eighty' }, [], /number from 0 to 65535/],
    [{ FHIR_MCP_PORT: '70000' }, [], /number from 0 to 65535/],
  ])('R16 refuses to start with %j %j', (env, args, says) => {
    const s = readSettings(env, args);
    expect('refuse' in s ? s.refuse : '').toMatch(says);
  });

  it('starts with nothing set, or with a log and a port', () => {
    expect(readSettings({}, [])).toMatchObject({ port: 8931 });
    expect(readSettings({ FHIR_MCP_LOG: 'x.log', FHIR_MCP_PORT: '9000' }, [])).toEqual({
      log: 'x.log',
      port: 9000,
    });
    expect(readSettings({ FHIR_MCP_HOST: '127.0.0.1' }, [])).toMatchObject({ port: 8931 });
  });

  it.each([STDIO, HTTP])('R16 %s says why on standard error, and ends', async (file) => {
    rmSync(logFile, { force: true });
    const { code, out, err } = await run(file, [], { FHIR_BASE_URL: 'https://records.example' });
    expect(code).toBe(1);
    expect(out).toBe('');
    expect(err).toContain('It never connects to a record server');
    expect(existsSync(logFile)).toBe(false);
  });
});

describe('over HTTP', () => {
  let web: Server, port: number, lines: LogLine[];
  beforeEach(async () => {
    lines = [];
    web = await listen(0, (l) => lines.push(l));
    ({ port } = web.address() as AddressInfo);
  });
  afterEach(() => {
    web.closeAllConnections();
    web.close();
  });

  const BODY = JSON.stringify(ask(1, 'tools/call', SUMMARY));
  const knock = (method: string, headers: Record<string, string> = {}, at = PATH, body = BODY) =>
    new Promise<{ status: number; text: string; allow: string | undefined }>((done, fail) => {
      const r = request(
        {
          host: HOST,
          port,
          method,
          path: at,
          headers: {
            accept: 'application/json, text/event-stream',
            'content-type': 'application/json',
            'mcp-protocol-version': '2026-07-28',
            'mcp-method': 'tools/call',
            'mcp-name': SUMMARY.name,
            ...headers,
          },
        },
        (res) => {
          let text = '';
          res.on('data', (d: Buffer) => (text += d.toString('utf8')));
          res.on('end', () =>
            done({ status: res.statusCode ?? 0, text, allow: res.headers.allow }),
          );
        },
      );
      r.on('error', fail);
      r.end(method === 'POST' ? body : undefined);
    });

  it.each(ERAS)('R21 serves a client of the %s specification', async (era) => {
    const client = await clientOn(
      new StreamableHTTPClientTransport(new URL(`http://${HOST}:${port}${PATH}`)),
      era,
    );
    expect((await client.listTools()).tools).toHaveLength(4);
    expect((await client.callTool(SUMMARY)).isError).not.toBe(true);
    await expect(client.callTool({ name: 'update_medication' })).rejects.toThrow('no such tool');
    expect(lines.map((l) => l.outcome)).toEqual(['allowed', 'refused']);
    await client.close();
  });

  it('R14 answers POST, and 405 to every other method, also for an older client', async () => {
    expect((await knock('POST')).status).toBe(200);
    for (const method of ['GET', 'DELETE', 'PUT', 'PATCH', 'OPTIONS']) {
      const r = await knock(method);
      expect([method, r.status, r.allow]).toEqual([method, 405, 'POST']);
    }
    expect((await knock('POST', {}, '/')).status).toBe(404);
    expect((await knock('POST', {}, `${PATH}/../etc`)).status).toBe(404);
  });

  it('R14 listens on this computer only', async () => {
    expect((web.address() as AddressInfo).address).toBe('127.0.0.1');
    const own = Object.values(networkInterfaces())
      .flat()
      .find((i) => i?.family === 'IPv4' && !i.internal);
    // On a computer without a network there is no second address to try.
    if (!own) return;
    const open = await new Promise<boolean>((done) => {
      const socket = net.connect({ host: own.address, port });
      socket.once('connect', () => done(true)).once('error', () => done(false));
    });
    expect(open).toBe(false);
  });
  it('R15 answers 403 to a web page, with a log line and without an answer', async () => {
    for (const origin of [
      'https://evil.example',
      'http://localhost:3000',
      `http://127.0.0.1.evil.example:${port}`,
      `http://127.0.0.1:${port}.evil.example`,
      `https://127.0.0.1:${port}`,
      'null',
      '',
    ]) {
      const r = await knock('POST', { origin });
      expect([origin, r.status]).toEqual([origin, 403]);
      expect(r.text).not.toContain('Rosalind');
    }
    expect(lines).toHaveLength(7);
    expect(lines[0]).toMatchObject({ tool: null, outcome: 'refused', why: 'wrong origin' });
    expect((await knock('POST', { origin: `http://127.0.0.1:${port}` })).status).toBe(200);
  });

  it('R15 answers 403 to a wrong host name, with a log line', async () => {
    for (const host of ['evil.example', `evil.example:${port}`, '127.0.0.1', `127.0.0.1:1`]) {
      const r = await knock('POST', { host });
      expect([host, r.status]).toEqual([host, 403]);
    }
    expect(lines.map((l) => l.why)).toEqual(Array(4).fill('wrong host'));
    expect((await knock('POST', { host: `localhost:${port}` })).status).toBe(200);
    const none = { method: 'POST', path: PATH, host: undefined, origin: undefined };
    expect(closedFor(none, port)?.status).toBe(403);
  });

  it('refuses a request that is too long, broken, or has a header that says something else', async () => {
    expect((await knock('POST', {}, PATH, 'x'.repeat(MOST_BYTES + 1))).status).toBe(413);
    expect((await knock('POST', {}, PATH, '{')).status).toBe(400);
    expect((await knock('POST', { 'mcp-name': 'find_patients' })).status).toBe(400);
    expect((await knock('POST')).status).toBe(200);
  });
});
