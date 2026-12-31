/** Creates the server: four tools, one resource, one prompt, and the gate that every call goes through. */
import { McpServer, ProtocolError, ProtocolErrorCode } from '@modelcontextprotocol/server';
import type { Result } from '@modelcontextprotocol/server';
import pkg from '../package.json' with { type: 'json' };
import { ABOUT_DATA, INSTRUCTIONS, PromptInput, promptText } from './about.ts';
import type { Log, LogLine } from './log.ts';
import { TOOLS } from './tools/index.ts';

const BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));
const refusal = (text: string): Result => ({
  isError: true,
  content: [{ type: 'text', text }],
});
/** The name goes into the log only when it looks like the name of a tool, because it could be anything. */
const nameForLog = (name: unknown) =>
  typeof name === 'string' && /^[a-z][a-z\d_]{0,39}$/i.test(name) ? name : null;

export function createServer(log: Log): McpServer {
  const server = new McpServer(
    { name: pkg.name, version: pkg.version },
    {
      instructions: INSTRUCTIONS,
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false },
      },
      // The SDK's own messages can repeat what was asked, so they go nowhere.
      logger: {},
    },
  );
  TOOLS.forEach((t) => t.register(server));

  // The SDK refuses an unknown tool and a wrong input before a tool runs, in its own words and without a log line.
  // This gate stands in front of it, so every call gets a line and every refusal says what to do.
  server.server.use('tools/call', async (request, ctx, next) => {
    const started = performance.now(),
      name = request.params?.name,
      input = request.params?.arguments ?? {},
      tool = typeof name === 'string' ? BY_NAME.get(name) : undefined,
      problem = tool?.refuse(input);
    let answer = refusal('Something went wrong in this server, so there is no answer.'),
      why: LogLine['why'] = !tool ? 'unknown tool' : (problem?.why ?? 'server error');
    if (tool && !problem)
      try {
        const given = await next(request, ctx);
        if (given.isError !== true) [answer, why] = [given, null];
      } catch {
        // The log line says "server error". The reason stays here, because it could hold what was asked.
      }
    try {
      log({
        time: new Date().toISOString(),
        tool: nameForLog(name),
        number: tool?.numberIn(input) ?? null,
        outcome: why === null ? 'allowed' : 'refused',
        why,
        ms: Math.round((performance.now() - started) * 10) / 10,
      });
    } catch {
      return refusal('This server can’t write its log, so it gives no answer.');
    }
    if (!tool)
      throw new ProtocolError(
        ProtocolErrorCode.InvalidParams,
        `There is no such tool here. The tools are ${[...BY_NAME.keys()].join(', ')}. None of them changes a record.`,
      );
    return problem ? refusal(problem.say) : answer;
  });
  server.registerResource(
    'about-the-data',
    'about://data',
    {
      title: 'About the data',
      description: 'Where the records come from, and what they aren’t good for',
      mimeType: 'text/markdown',
    },
    (uri) => ({ contents: [{ uri: uri.href, mimeType: 'text/markdown', text: ABOUT_DATA }] }),
  );
  server.registerPrompt(
    'summarize-with-records',
    {
      title: 'Summarize with records',
      description: 'Asks for a summary with a record number behind each sentence',
      argsSchema: PromptInput,
    },
    ({ patient_number }) => ({
      messages: [{ role: 'user', content: { type: 'text', text: promptText(patient_number) } }],
    }),
  );
  return server;
}
