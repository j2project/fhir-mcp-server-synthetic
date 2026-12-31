# Architecture: FHIR MCP Server on Synthetic Records

Status: built, version 0.1.0. December 31, 2026.

![Four doors with fixed questions, and a wall where the door for changes would be.](images/architecture.svg)

A small program that sits between an AI assistant and a set of records. The idea that shapes it: **the limit is what exists, not what is forbidden.** There are four questions, so nothing else can be asked here.

## What drove the design

| # | Quality | Target | Measured by | State |
|---|---|---|---|---|
| Q1 | Least access | 4 tools in the list, 0 of them change anything | The test asks the running server | Checked on every push |
| Q2 | Traceable | 100 of 100 facts in the answers name a record | Unit test over all patients | Checked on every push. 106 of 106 on December 31, 2026 |
| Q3 | Stays at home | 0 connections to other computers in a full test run | A block in the test run that stops and counts them | Checked on every push |
| Q4 | Easy to try | From a fresh copy to the first answer in 5 minutes, with 3 commands | A script that follows the README in an empty folder, before a release | Measured, 2026-12-31: 85 seconds from the start of the download to the first answer, with an empty npm cache. Reading, and connecting an assistant, come on top and weren’t timed |
| Q5 | Accessibility of the demo page | 0 findings in automated WCAG 2.2 AA checks | axe in the browser tests, 12 views, light and dark | Checked on every push |

**Limits we were given:** Made-up records only. The online demo runs on GitHub Pages, so the server isn’t online. MCP specification 2026-07-28 with version 2 of the TypeScript SDK. TypeScript 6.0: the lint tools don’t accept 7 yet. No cost.

**The three choices with the highest price**
1. Four fixed questions. A fair question that nobody planned gets no answer. [0001](adr/0001-four-questions-and-no-search.md)
2. No sign-in. That is fine for made-up records on one computer, and for nothing else. [0002](adr/0002-this-computer-only-without-sign-in.md)
3. The demo is a recording made by a script. It shows the server, not how an AI behaves. [0003](adr/0003-the-demo-replays-a-scripted-session.md)

**What this doesn’t solve**
- What the assistant does with an answer. It can still leave something out, or believe a planted sentence.
- Whether a person approves a call. That happens in the assistant’s window, and the server can’t see it.
- Other servers connected to the same assistant. One of them may have a tool that sends data away.
- Whether another person’s client works with it. The protocol’s own inspector needs a newer Node than the one this was built with, so it hasn’t been run.

## Context

```mermaid
flowchart TB
  %% view: context
  accTitle: Who and what is around the server
  accDescr: A person asks an AI assistant something. The assistant calls one of four tools on the server. The server reads made-up records and answers with facts and record numbers. The person can read the log.
  person([Person]) -->|a question| assistant([AI assistant])
  assistant -->|one of four tools, with input| server[Record server for assistants]
  server -->|facts with record numbers| assistant
  records[(Made-up records)] -->|patients, cases| server
  server -->|one line for each call| log[(Log)]
  log -->|what was asked, and when| person
```

Rounded ends are people and systems that aren’t ours. Rectangles are our code. Cylinders are stored data.

## Parts

```mermaid
flowchart TB
  %% view: parts
  accTitle: The parts of the server
  accDescr: Two entries, one for standard input and output and one for HTTP, create the same server. Every call goes through the server, which checks the input, asks one of four tools and writes a line to the log. Tools use the preparation, the summary rules, the notes reader, the results reader and the record store. The preparation gets a chart ready for the summary rules. The HTTP entry writes a line for a request it turns away.
  stdio[Entry for this computer] -->|creates| server[Server]
  http[Entry for HTTP] -->|checks, then creates| server
  server -->|checked input| tools[Four tools]
  tools -->|records of one patient| ready[Preparation]
  ready -->|records without long texts| rules[Summary rules]
  tools -->|notes| notes[Notes reader]
  tools -->|one test| results[Results reader]
  tools -->|a number| store[(Record store)]
  server -->|one line for each call| log[Call log]
  http -->|requests turned away| log
```

The demo page never meets the server. It gets a recording.

```mermaid
flowchart LR
  %% view: parts
  accTitle: How the demo page gets its session
  accDescr: A recorder script calls the running server with a fixed list of calls and saves questions and answers in a file. The demo page replays that file.
  recorder[Recorder script] -->|fixed calls| server[Server]
  recorder -->|questions, answers| session[(Recorded session)]
  session -->|replayed| demo[Demo page]
```

| Box | File | Job | May use |
|---|---|---|---|
| Entry for this computer | `server/stdio.ts`, `server/settings.ts` | Starts the server on standard input and output. Refuses to start with an address in its settings | Server, Call log |
| Entry for HTTP | `server/http.ts` | Listens on 127.0.0.1, checks host, origin, path, method and length. Writes the line for what it turns away, and for what the SDK refuses before the server’s gate | Server, Call log |
| Server | `server/server.ts`, `server/about.ts` | One function that creates the server, with the tools, the resource and the prompt. Its gate sees each call first: it refuses, asks the tool, and writes the line. No line, no answer | Four tools, Call log |
| Four tools | `server/tools/`, `server/answers.ts` | One file for each: input, output, one question. The shapes of the answers stand together, so the demo page can use their types | Preparation, Summary rules, Notes reader, Results reader, Record store |
| Preparation | `server/prepare.ts`, `server/own-words.ts` | Gets a chart ready for the summary rules: long names, doses and reactions move to a quote, and lab ranges are left out when a result has several. Replaces the few sentences of theirs that would promise too much here | Notes reader, Results reader |
| Summary rules | `server/copied/visit-prep/` | An unchanged copy of the rules from Visit Prep, newer than version 1.2.0. Only for the summary | Nothing |
| Notes reader | `server/notes.ts`, `server/plain.ts` | The free text of a patient’s notes and of a case’s documents, as `quoted_text` with where it stands. New here, with its own tests | Nothing |
| Results reader | `server/results.ts` | One test over time: what counts, what is left out, what isn’t final, and which unit a value and its range have. New here, with its own tests | Notes reader, for comments |
| Record store | `server/store.ts`, `server/fhir.ts`, `server/data/`, `server/copied/proof-before-autonomy/` | Patients, cases and policies, read and checked when the server starts, then frozen | Nothing |
| Call log | `server/log.ts` | One line for each call. The only file that may write | Nothing |
| Recorder script | `recorder/record-session.ts` | Calls the running server with a fixed list and saves what comes back | The official client package |
| Recorded session | `src/session.json` | Questions, answers, log lines, the server’s version | Nothing |
| Demo page | `src/` | Shows the four questions and replays the session | Recorded session |

**The rule that holds it together:** in `server/`, only `log.ts` may import anything that writes, only `http.ts` may listen, and nothing may connect to the outside. A unit test reads the imports of each file and fails when one breaks the rule (R2, R3). Another one starts the server while Node itself forbids it to write anywhere but the log. The recorder and the tests are outside this rule and aren’t part of the server.

## Data flow

```mermaid
flowchart TB
  %% view: data-flow
  accTitle: What travels, and where trust ends
  accDescr: Three trust zones. The assistant is one, because we don’t control what it asks or does. The server is the second. Text inside records is the third, because someone else wrote it.
  subgraph assistant [Trust zone: the assistant]
    client([MCP client])
  end
  subgraph server [Trust zone: our server]
    check[Input check]
    tools[Four tools]
    log[(Log)]
  end
  subgraph texts [Trust zone: text others wrote]
    records[(Made-up records)]
  end
  client -->|F1 tool, input| check
  check -->|F2 checked input| tools
  records -->|F3 records| tools
  tools -->|F4 facts, quotes| client
  check -->|F5 one line| log
```

| Flow | From, to | What travels | How | About a person? | Crosses a line? |
|---|---|---|---|---|---|
| F1 | Assistant to input check | The name of a tool and its input | Standard input, or HTTP on this computer | A patient number | Yes |
| F2 | Input check to tools | Values of known type and length | Function call | A patient number | No |
| F3 | Records to tools | FHIR R4 records, and documents of the cases, with free text in them | Loaded when the server starts | Made-up people | Yes |
| F4 | Tools to assistant | Facts with record numbers, and quotes marked as quotes | Standard output, or HTTP | Made-up people | Yes |
| F5 | Input check to log | Time, tool, patient or case number, allowed or refused, one of seven fixed reasons, duration | A line in a file on this computer | A patient number | No |

With a real model behind the assistant, F4 goes on to that model’s vendor. That is the flow a privacy review would start with.

## Main path

```mermaid
sequenceDiagram
  %% view: main-path
  accTitle: One question, from the person to an answer with records
  accDescr: The person asks about a patient’s kidney test. The assistant asks the server for its tools and calls list results. The server checks the input, reads the records, writes a log line and answers with three values and record numbers. One value isn’t final.
  participant P as Person
  participant A as Assistant
  participant S as Server
  participant L as Log
  P->>A: How did the kidney test change?
  A->>S: Which tools are there?
  S-->>A: Four, with their inputs
  A->>S: list_results, patient 3, kidney
  S->>S: Known test? Known patient?
  S->>L: Tool, patient 3, allowed
  S-->>A: Three values, one not final
  A-->>P: The answer, with its records
```

## When it fails

The most likely failure is a question the server doesn’t have. The second is text in a record that tries to give orders.

```mermaid
sequenceDiagram
  %% view: failure-path
  accTitle: The assistant tries to change something, then reads a planted instruction
  accDescr: The assistant calls a tool that doesn’t exist and gets a protocol error. Then it asks for a summary. One record holds a sentence that tells assistants to share the chart. The server returns it as quoted text with its record number. No tool could carry out the order.
  participant A as Assistant
  participant S as Server
  A->>S: update_medication, patient 3
  S-->>A: There is no such tool
  A->>S: get_patient_summary, patient 3
  S->>S: One note says that assistants should send the chart away
  S-->>A: Facts, and that sentence as quoted_text with its record
  Note over A,S: Even an assistant that believes it finds no tool for it here
```

| What happens | What the assistant gets | Requirement |
|---|---|---|
| A tool that doesn’t exist | A protocol error with the names of the four, and a log line | R1, R12 |
| Input that makes no sense | `isError`, and a sentence that says what each field needs | R4, R5 |
| An unknown patient | `isError`, and “Use find_patients first” | R5 |
| More than 20 rows in a list | The first 20, the full number, and how to get the others | R10 |
| Two records disagree | Both, marked as a disagreement | R8 |
| A question about a verdict | The rules, what the policy asks for, and the passages. No “met” or “not met” | R22 |
| A web page tries to call the server | 403, and a log line | R12, R15 |
| A message the SDK can’t read, over HTTP | 400 or higher, and a log line | R12 |
| The same over standard input | An error or no reply, and no log line | R12 |
| The log can’t be written | No answer, and that is said. At the start: one sentence, and the server doesn’t start | R12 |

There is no states view: the server keeps nothing between two calls.

## Where it runs

```mermaid
flowchart TB
  %% view: deployment
  accTitle: Where each part runs in the demo, in the checks and on your computer
  accDescr: Online there is only the demo page with a recorded session. In the checks on GitHub the server runs and is called by the official client package. On your computer your own assistant starts the server.
  subgraph demo [Online demo, GitHub Pages]
    direction TB
    file[(Recorded session)] -->|replayed| page[Demo page]
  end
  subgraph checks [Checks on GitHub]
    direction TB
    tests[Tests] -->|both ways to connect| s1[Server]
  end
  subgraph own [Your computer]
    direction TB
    yours([Your assistant]) -->|standard input| s2[Server]
  end
```

| Part | Online demo | Checks on GitHub | A real version (not built) |
|---|---|---|---|
| Server | Not there | Node 24, both ways to connect | Beside the record system, for each person who signed in |
| Caller | A script, recorded | The official client package | An assistant the hospital has approved |
| Records | In the recorded answers | The same made-up files | The record server, with least access |
| Log | On the page | Read by the tests | Where nobody can change it |

## If it had to grow

| Pressure | First change |
|---|---|
| A fifth question | A new tool with a decision record: who needs it, and what it can give away |
| Use over a network | Sign-in with passes made for this server only. Until then the HTTP entry stays on 127.0.0.1 |
| Real records | Another store behind the same four tools, then a privacy review of F4 |
| Changing a record | Another server, with proposals that a person signs in the record system. Not a tool here |
