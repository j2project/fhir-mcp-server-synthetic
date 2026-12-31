/** Entry for this computer: an assistant starts this file and talks to it over standard input and output. */
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { openLog } from './log.ts';
import { createServer } from './server.ts';
import { readSettings } from './settings.ts';

/** Starts, or says in one sentence why it can't. */
function start(): { say: string } | { refuse: string } {
  const settings = readSettings(process.env, process.argv.slice(2));
  if ('refuse' in settings) return settings;
  const log = openLog(settings.log);
  if ('refuse' in log) return log;
  serveStdio(() => createServer(log), { maxSubscriptions: 0 });
  return { say: `Four questions, made-up records. The log is ${settings.log}` };
}
const it = start();
if ('refuse' in it) process.exitCode = 1;
// Standard output belongs to the protocol. Words for a person go to standard error.
process.stderr.write(`${'refuse' in it ? it.refuse : it.say}\n`);
