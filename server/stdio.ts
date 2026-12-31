/** Entry for this computer: an assistant starts this file and talks to it over standard input and output. */
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { openLog } from './log.ts';
import { createServer } from './server.ts';
import { readSettings } from './settings.ts';

const settings = readSettings(process.env, process.argv.slice(2));
// Standard output belongs to the protocol. Words for a person go to standard error.
if ('refuse' in settings) {
  process.stderr.write(`${settings.refuse}\n`);
  process.exitCode = 1;
} else {
  const log = openLog(settings.log);
  serveStdio(() => createServer(log), { maxSubscriptions: 0 });
  process.stderr.write(`Four questions, made-up records. The log is ${settings.log}\n`);
}
