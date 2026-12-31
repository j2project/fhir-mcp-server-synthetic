/**
 * Stops every connection that leaves this computer, and remembers it.
 * The tests load it, and so does the server when a test starts it: node --import ./server/test/no-network.ts
 */
import net from 'node:net';
import { networkInterfaces } from 'node:os';

export const outside: string[] = [];
/** Its own addresses count as this computer. A test needs one, to see that the server doesn't answer there. */
const HERE = new Set([
  'localhost',
  ...Object.values(networkInterfaces()).flatMap((all) => (all ?? []).map((i) => i.address)),
]);

/** Node calls connect in several forms. This finds the host in each. Null is a pipe between two programs. */
function hostOf(args: unknown[]): string | null {
  const [first] = args,
    options: unknown = Array.isArray(first) ? first[0] : first;
  if (typeof options === 'object' && options !== null) {
    if (typeof Reflect.get(options, 'path') === 'string') return null;
    const host: unknown = Reflect.get(options, 'host');
    return typeof host === 'string' ? host : 'localhost';
  }
  return typeof args[1] === 'string' ? args[1] : 'localhost';
}

const connect = Reflect.get(net.Socket.prototype, 'connect');
Reflect.set(net.Socket.prototype, 'connect', function (this: net.Socket, ...args: unknown[]) {
  const host = hostOf(args);
  if (host !== null && !HERE.has(host)) {
    outside.push(host);
    process.stderr.write(`BLOCKED a connection to ${host}\n`);
    throw new Error(`Blocked a connection to ${host}`);
  }
  return Reflect.apply(connect, this, args) as net.Socket;
});
