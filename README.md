<img src="public/favicon.svg" width="56" alt="">

# FHIR MCP Server on Synthetic Records

[![Check and publish](https://github.com/j2project/fhir-mcp-server-synthetic/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/j2project/fhir-mcp-server-synthetic/actions/workflows/check.yml)

An AI assistant can ask this server four questions about made-up patients. Through this server it can’t ask a fifth, and it can’t change anything, because there is no tool for that.

**FHIR** is a shared way to write down health records, so that one system can read another’s. **MCP**, the Model Context Protocol, is a shared way for an AI assistant to ask another program for something.

**[Try it](https://j2project.github.io/fhir-mcp-server-synthetic/)** · [Technical specification](docs/technical-specification.md) · [Architecture](docs/architecture.md) · [Threat model](docs/threat-model.md) · [Design decisions](docs/design-decisions.md) · [Release notes](docs/releases/0.1.1.md)

![The start page: four open doors, each with a question an assistant may ask. Where a fifth door for changing a record would be, there is a brick wall.](docs/images/four-questions.png)

> Demonstration with made-up data. Not for clinical use.

## The problem

When an AI gets access to health records, the usual safeguard is a sentence in its instructions: “Only read, never change.” A sentence can be ignored, or overruled by text in a record. What the AI has no tool for, it can’t do.

**What this server can’t do:** it can’t stop an assistant from believing a sentence in a record, and it can’t stop it from passing an answer on to another tool or to its vendor. It limits what goes out. What happens then is up to the assistant.

## What I designed

![An assistant in front of four doors with fixed questions. Where a fifth door for changing a record would be, there is only a wall.](docs/images/architecture.svg)

The server has four narrow tools, each named after the question it answers:

| Tool | The question |
|---|---|
| `find_patients` | Which made-up patients are there? |
| `get_patient_summary` | What is known about this patient? |
| `list_results` | How did one test change? |
| `get_prior_auth_case` | Which evidence is there for this request? |

Each fact names its record. When two records disagree, both are shown and nothing is chosen. When something wasn’t found, the answer says so, and says how many records it searched and that it didn’t search the notes. For a prior authorization, a health plan’s approval before a treatment, the server puts each rule beside the documents and never says whether it is met.

Notes come back in a field called `quoted_text`: somebody else’s words, to report and never to follow. One note holds a planted order for AI assistants, so you can see what happens to it.

Each call of a tool leaves one line in a log, also when it’s refused. If the line can’t be written, there is no answer. A message that never becomes a call, such as broken JSON over standard input, gets no record and leaves no line. The [technical specification](docs/technical-specification.md#3-the-four-tools) lists what that covers.

![A step of the recorded session: the question, the answer with a planted order shown as a quote, and the log line beside each other](docs/images/text-that-gives-orders.png)

## See it in two minutes

[The online page](https://j2project.github.io/fhir-mcp-server-synthetic/) replays a session that a script recorded with the real server. No AI is involved, and the first line of the page says so.

1. Choose the door **What is known?** Two records name two doses, and the server picks neither.
2. Go back to the doors and choose **See it refused**. That’s what happens when somebody asks for a change.
3. Open the last step, **A planted order**, and read the note.

## What this shows

| Skill | Where to look |
|---|---|
| Limits by design, not by instruction | Four tools and no code that could change a record. A test reads every file for it: `server/test/source.test.ts` |
| Designing for an AI as the reader | Names, descriptions and errors tell an assistant what to do next. See `server/tools/` |
| Honest about gaps | “Not found”, “not final” and “records disagree” are part of the answers, and so is the list of records that weren’t used |
| Thinking like an attacker | Twelve threats with a control, a test and what remains: [threat model](docs/threat-model.md) |
| Health data in its real shape | FHIR R4 records with real codes. Missing and different units, half dates, mistakes and unfinished results are handled and tested |
| Letting others look for faults | An independent AI review of the finished version found fifteen, three of them serious. All are repaired and listed: [defects](docs/defects.md) |
| Showing something technical to people | The four doors and the wall, and each call as question, answer and log line |

## Run it

You need Node 24 or newer. There’s no account to create and no key to add. Three commands bring you from a fresh copy to the first answer:

```console
cd fhir-mcp-server-synthetic
npm ci
npm run ask
```

`npm run ask` starts the server, asks for one summary and prints it with its warnings and gaps. No AI is needed for that. `npm run ask -- P-1003` asks about another patient.

### Connect an assistant

An assistant that can start an MCP server on your computer should be able to use it.

Connect this server by itself, turn off your assistant’s own tools that can send or change things, such as a terminal, file writing, web access or email, and leave on any setting that asks you before a tool runs. One note and one case document in the made-up records hold text that tells an assistant what to do, so you can see what yours does with it.

Many assistants take a block like this one in their settings. Put in the full path to your copy:

```json
{
  "mcpServers": {
    "made-up-records": {
      "command": "node",
      "args": ["/full/path/to/fhir-mcp-server-synthetic/server/stdio.ts"]
    }
  }
}
```

On Windows, write the path with forward slashes, such as `C:/projects/fhir-mcp-server-synthetic/server/stdio.ts`. Then ask your assistant: “Which made-up patients are there with a name that starts with Tho?”

With a real assistant, the answers go on to the company behind its model. These records are made up, so that does no harm here.

`npm run start:http` starts the same server at `http://127.0.0.1:8931/mcp`, for this computer only. Three settings can be changed: `FHIR_MCP_LOG` (where the log goes, `calls.log` if you don’t say), `FHIR_MCP_PORT`, and `FHIR_MCP_HOST`, which accepts nothing but `127.0.0.1`.

### Tried with

| Client | Specification | How | When |
|---|---|---|---|
| The official TypeScript client package, 2.6.0 | 2026-07-28 | Both ways to connect, in the tests | December 31, 2026 |
| The same package, as an older client | 2025 | Both ways to connect, in the tests | December 31, 2026 |

No assistant has been tried yet. The protocol’s own inspector hasn’t been run either, because it needs a newer version of Node than the one on the computer this was built on.

### The page and the checks

`npm run dev` opens the demo page on your computer. `npm run check` runs everything: formatting, types, lint, unit tests, the build and the browser tests. The browser tests look for WCAG 2.2 AA problems in light and dark, and they check the layout at five widths from 320 to 1440 px. They use the Chrome on your computer.

## Limits

- Patients, notes, rules and cases are made up. It must not guide care or coverage.
- A mark on a quote is a hint. An assistant can still follow what the quote says. How assistants behave with it wasn’t tested.
- There is no sign-in. The server is meant for one computer and doesn’t belong on a network.
- The summary reads allergies, five tests and medicines. Everything else is listed as not used.
- The online page is a recording. It shows the server and says nothing about how an AI would use it.
- An AI reviewer that didn’t build it checked version 0.1.0, and another read the changes for 0.1.1. No person from the field has read or tried it, and no FHIR validator has checked the records.
- Automated accessibility checks pass, but nobody has gone through the page with a screen reader yet.

## Related work

The rules for the summary are an unchanged copy from [Visit Prep](https://github.com/j2project/visit-prep). The cases and their policy come from [Proof Before Autonomy](https://github.com/j2project/proof-before-autonomy), without the expected answers. The parts of the page come from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components). See more at [j2pro.net/portfolio](https://j2pro.net/portfolio/).

## Credits

Designed and directed by Julian Gutierrez, built with AI coding tools, reviewed and tested. MIT license. Fonts: Inter and Space Grotesk, under the SIL Open Font License.
