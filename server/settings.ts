/** What may be set from outside: where the log goes, and the port for HTTP. Anything else stops the start. */
import { fileURLToPath } from 'node:url';

export interface Settings {
  log: string;
  port: number;
}
const KNOWN = ['FHIR_MCP_LOG', 'FHIR_MCP_PORT', 'FHIR_MCP_HOST'];
const isAddress = (x: string) => /^\s*[a-z][a-z\d+.-]*:\/\//i.test(x);

export function readSettings(
  env: Readonly<Record<string, string | undefined>>,
  args: readonly string[],
): Settings | { refuse: string } {
  const unknown = Object.keys(env).find((k) => /fhir/i.test(k) && !KNOWN.includes(k));
  if (unknown !== undefined || args.some(isAddress) || isAddress(env.FHIR_MCP_LOG ?? ''))
    return {
      refuse: `This server only reads the made-up records that come with it. It never connects to a record server, so it doesn’t start with an address of one. Take out ${unknown ?? 'the address'} and start again.`,
    };
  if (args.length > 0)
    return { refuse: 'This server takes no arguments. Take them out and start again.' };
  const host = env.FHIR_MCP_HOST;
  if (host !== undefined && host !== '127.0.0.1')
    return {
      refuse:
        'This server has no sign-in, so it listens on this computer only, at 127.0.0.1. Take out FHIR_MCP_HOST and start again.',
    };
  const port = env.FHIR_MCP_PORT ?? '8931';
  if (!/^\d{1,5}$/.test(port) || Number(port) > 65535)
    return { refuse: 'FHIR_MCP_PORT has to be a number from 0 to 65535.' };
  return {
    log: env.FHIR_MCP_LOG || fileURLToPath(new URL('../calls.log', import.meta.url)),
    port: Number(port),
  };
}
