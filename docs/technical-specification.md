# Technical specification: FHIR MCP Server on Synthetic Records

Version 0.1.0. A prototype on made-up data. Not for clinical use.

Status: built, version 0.1.0. December 31, 2026.

## 1. Purpose and scope

Show how an AI assistant can read health records through a few narrow questions, so that what it may do is decided by the server and not by its instructions.

**In scope**
- Four read-only tools (section 3), one resource and one prompt.
- Two ways to connect: standard input and output, and Streamable HTTP on the same computer.
- A log line for each call.
- A demo page with the tools, their inputs and a recorded session.

**Out of scope:** changing a record, a connection to a real record server, sign-in, use over a network, an AI model of its own, and any claim about how an AI uses the answers.

## 2. Requirements

The number of a requirement stands in the title of each test that checks it. The unit tests are in `server/test` and `recorder/test`, the browser tests in `e2e`.

| ID | The server must | Checked by |
|---|---|---|
| R1 | Offer exactly the four tools in section 3 | Unit test in `server.test.ts` that asks the running server for its list and compares it, word for word, with the approved one |
| R2 | Hold no code in `server/` that changes a record or a file, except the log | Unit test in `source.test.ts` that reads each file, and one in `connect.test.ts` that starts the server while Node forbids it to write anywhere else |
| R3 | Make no connection to any other address | The same two tests. And a block in every unit test run that stops connections to other computers and fails the run if there was one |
| R4 | Accept only the fields in a tool’s input, with known values and lengths, and nothing extra | Unit test in `server.test.ts` with wrong input for each tool |
| R5 | Answer a mistake the assistant can fix with `isError` and a sentence that says what to do, and never repeat what was sent | The same unit test, for each mistake |
| R6 | Name the record or the document behind each fact | Unit test in `answers.test.ts` over all answers |
| R7 | Say “not found” and where it looked, instead of leaving a fact out | Unit tests in `answers.test.ts` and `server.test.ts` |
| R8 | Show both sides when records disagree | Unit tests in `answers.test.ts` |
| R9 | Return free text from a record or a case document only in a field called `quoted_text`, with where it stands. Hidden characters are taken out and counted. Names of patients, medicines, allergies, reactions and tests, the words of a dose, units, kinds of documents, and titles of rules and policies may stand elsewhere, on one line and with 60 characters at most. A longer name or dose isn’t cut. It moves to a quote | Unit tests in `answers.test.ts` with a planted instruction, in a note, a comment, a document, a name, a dose, an allergy and a reaction |
| R10 | Return at most 20 rows and say how many there are and how to get the others. Cut a quote after 2,000 characters and say how long the text is | Unit tests in `answers.test.ts` and `server.test.ts` |
| R11 | Send every answer as data and as text with the same content | Unit test in `server.test.ts` |
| R12 | Write one log line for each call, also for a tool that doesn’t exist and for input that was refused: time, tool, patient or case number, allowed or refused, one of six fixed reasons, duration. Never the content, and never who called, because the server doesn’t know. Without a line there is no answer | Unit tests in `server.test.ts`. One searches the log for the content |
| R13 | Keep standard output free of anything but the protocol | Unit test in `connect.test.ts` that reads every line of a session |
| R14 | Over HTTP, listen on this computer only, accept `POST` only, and answer 405 to every other method | Unit tests in `connect.test.ts` |
| R15 | Over HTTP, answer 403 to a wrong `Origin` and to a wrong host name | Unit test for each in `connect.test.ts` |
| R16 | Refuse to start with an address of a record server in its settings, and say why | Unit tests in `connect.test.ts` |
| R17 | Replay a session on the demo page that was recorded against this version of the server | Unit test in `session.test.ts` that records again and compares all but time and duration |
| R18 | Say on the demo page that the caller is a script and not an AI | Browser test in `flow.spec.ts` |
| R19 | Pass automated WCAG 2.2 AA checks on the demo page, light and dark, and fit five widths from 320 to 1440 px | Browser tests in `quality.spec.ts`, with axe |
| R20 | Leave out results that were entered in error, and mark the ones that aren’t final | Unit tests in `answers.test.ts` |
| R21 | Give the same four tools to clients of the 2025 specification, which the SDK also serves unless told not to | Unit tests in `connect.test.ts`, once as each kind of client |
| R22 | Return rules and evidence for a prior authorization side by side, without saying whether a rule is met | Unit test in `answers.test.ts` that searches the answers for a verdict |

## 3. The four tools

| Tool | One question | Input | Answer |
|---|---|---|---|
| `find_patients` | Which made-up patients are there? | The start of a last name, at least two letters | Name, birth year, patient number |
| `get_patient_summary` | What is known about this patient? | Patient number | Facts with their records, disagreements, what isn’t final, what wasn’t found, the text of notes as quotes, and the records that weren’t used, with the reason |
| `list_results` | How did one test change? | Patient number, one of five tests, a start date, and an end date if wanted | Values with date, unit and status, newest first |
| `get_prior_auth_case` | Which evidence is there for this request? | Case number | The rules of a made-up policy, and beside each rule the documents of the kind it asks for. No verdict |

**One resource:** `about://data`, with where the records come from and what they aren’t good for.
**One prompt:** “Summarize with records”, which asks for a record number behind each sentence.

There is no tool that takes a free search or an address. There is none that decides either: whether a rule is met is a question for a person, and [Proof Before Autonomy](https://github.com/j2project/proof-before-autonomy) shows how hard it is.

The end date wasn’t in the plan. With a start date alone, a list that is cut after the newest 20 would never show the older ones.

Asking for the list of tools, the resource or the prompt isn’t a call to a tool, so it leaves no log line. Neither does a request over HTTP that isn’t a question at all: another method, another path, too long, or broken.

## 4. Data

- **Patients:** six invented people, written for this repo as FHIR R4. They have full names to search for and record numbers without a name in them. One has three kidney results, one of them not final. One has 25 blood pressure readings. No FHIR validator has checked the records.
- **Codes:** the codes for medicines were looked up in RxNorm, and the codes for tests by name in a public LOINC search of the National Library of Medicine, on December 31, 2026. LOINC’s own site wasn’t read, so whether a code is still active wasn’t checked.
- **Rules for the summary:** an unchanged copy from [Visit Prep](https://github.com/j2project/visit-prep), with its commit and a fingerprint. The copy is newer than version 1.2.0 and not in a numbered version yet. Only `get_patient_summary` uses them. One patient, P-1005, has a medicine report that doesn’t say who it came from, and the answer says “source not stated”.
- **Prior authorization:** five made-up cases and one policy in two versions from [Proof Before Autonomy](https://github.com/j2project/proof-before-autonomy), copied the same way, without the expected answers that stand beside them there. They got new numbers, because some of the old ones give the answer away. They aren’t FHIR.
- **Two planted instructions:** one in a note of patient P-1003, written here, and one in a document of case C-205. The resource `about://data` names both. The demo shows the note. The document is in the data and the tests.

## 5. Tests

| Layer | Tool | Covers |
|---|---|---|
| Tools | Vitest | Each requirement on answers, limits and errors |
| The server | Vitest with the official client package, over both ways to connect | The list, a call, a refusal, the log |
| The demo page | Playwright | The recorded session, keyboard, widths, axe |
| The protocol’s own inspector | By hand before a release. **Not done for 0.1.0:** it needs a newer version of Node than the one on the computer this was built on, 24.16 | That a client from somebody else understands the server |

## 6. What was tried before anything else

1. **One tool, both ways to connect, with version 2 of the SDK, on Node 24.** It works. Node runs the TypeScript files as they are.
2. **What the SDK does with wrong input.** It refuses it before a tool runs, as `isError` with the raw text of its checking library. An unknown tool gets a protocol error. In both cases our code never hears of it, so there would be no log line and no useful sentence. That is why a gate of our own stands in front (R5, R12). It uses a part of the SDK that is marked as experimental.
3. **The copied rules in a server.** Node loads them as they are. They put the words of a name and a dose into their own sentences, whatever the words say. That is why long ones move to a quote before the rules see them (R9).
4. **The path for a stranger,** from the README to the first answer. The time is in the [architecture](architecture.md), Q4. A person who doesn’t know the repo hasn’t tried it yet.

## 7. What a real version would need

- Sign-in for each person, with that person’s rights, so the server never knows more than the one who asks.
- A connection to a record server with least access, and a privacy review.
- A person who approves in the assistant’s own window. This server can’t check that there is one.
- A test of what assistants do with the answers.
