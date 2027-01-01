# Technical specification: FHIR MCP Server on Synthetic Records

Version 0.1.1. A prototype on made-up data. Not for clinical use.

Status: built, version 0.1.1. January 1, 2027.

## 1. Purpose and scope

Show how an AI assistant can read health records through a few narrow questions, so that what it may do is decided by the server and not by its instructions.

**In scope**
- Four read-only tools (section 3), one resource and one prompt.
- Two ways to connect: standard input and output, and Streamable HTTP on the same computer.
- A log line for each call.
- A demo page with the tools, their inputs and a recorded session.

**Out of scope:** changing a record, a connection to a real record server, sign-in, use over a network, an AI model of its own, and any claim about how an AI uses the answers.

## 2. Requirements

The number of a requirement stands in the title of at least one test that checks it. R19 is the exception: its tests are in `e2e/quality.spec.ts`, a file this repo shares with others, which knows no numbers. The unit tests are in `server/test`, `recorder/test` and `test`, the browser tests in `e2e`.

| ID | The server must | Checked by |
|---|---|---|
| R1 | Offer exactly the four tools in section 3 | Unit test in `server.test.ts` that asks the running server for everything it tells an assistant and compares it, word for word, with the approved text: the instructions, the four tools, the resource and the prompt |
| R2 | Hold no code in `server/` that changes a record or a file, except the log | Unit test in `source.test.ts` that reads each file, and one in `connect.test.ts` that starts the server while Node forbids it to write anywhere else |
| R3 | Make no connection to any other address | The same two tests. And a block in every unit test run that stops connections to other computers and fails the run if there was one |
| R4 | Accept only the fields in a tool’s input, with known values and lengths, and nothing extra | Unit test in `server.test.ts` with wrong input for each tool |
| R5 | Answer a mistake the assistant can fix with `isError` and a sentence that says what to do, and never repeat what was sent | Unit tests in `server.test.ts`: the same one, and one that puts a word into each field and looks for it in the answer |
| R6 | Name the record or the document behind each fact | Unit test in `answers.test.ts` over all answers |
| R7 | Say “not found” instead of leaving a fact out, and where it looked: how many records there are, how many were searched, and that notes weren’t | Unit tests in `answers.test.ts`, `server.test.ts` and `summary.test.ts`. One counts the records in each file |
| R8 | Show both sides when records disagree | Unit tests in `answers.test.ts` |
| R9 | Return free text from a record, a case document or a policy only in a field called `quoted_text`, with where it stands. Hidden characters are taken out and counted. The few short texts that may stand elsewhere are listed under this table | Unit tests in `quotes.test.ts` and `answers.test.ts` with planted instructions. One puts its own word into each place of a record and compares the ones that come back outside a quote with that list |
| R10 | Return at most 20 rows in a list and say how many there are and how to get the others. Cut a quote after 2,000 characters and say how long the text is | Unit tests in `paging.test.ts`, which follow the hint until nothing is left, and in `answers.test.ts` |
| R11 | Send every answer as data and as text with the same content | Unit test in `server.test.ts` |
| R12 | Write one log line for each call of a tool that it can read, also when the tool doesn’t exist or the input is refused. Over HTTP, also write one for each request it turns away, except a method other than `POST`. A line has time, tool, patient or case number, allowed or refused, one of seven fixed reasons, duration. It never has the content, and never who called, because the server doesn’t know. Without a line there is no answer. What leaves no line is named in section 3 | Unit tests in `server.test.ts` and `connect.test.ts`. One searches the log for the content, and two send what leaves no line |
| R13 | Keep standard output free of anything but the protocol | Unit test in `connect.test.ts` that reads every line of a session |
| R14 | Over HTTP, listen on this computer only, accept `POST` only, and answer 405 to every other method | Unit tests in `connect.test.ts` |
| R15 | Over HTTP, answer 403 to a wrong `Origin` and to a wrong host name | Unit test for each in `connect.test.ts` |
| R16 | Refuse to start with an address of a record server in its settings, and say why | Unit tests in `connect.test.ts` |
| R17 | Replay a session on the demo page that was recorded against this version of the server | Unit test in `session.test.ts` that records again and compares all but time and duration |
| R18 | Say on the demo page that the caller is a script and not an AI | Browser test in `flow.spec.ts` |
| R19 | Pass automated WCAG 2.2 AA checks on the demo page, light and dark, and fit five widths from 320 to 1440 px | Browser tests in `quality.spec.ts`, with axe |
| R20 | Leave out results that were entered in error, and mark the ones that aren’t final | Unit tests in `answers.test.ts` |
| R21 | Give the same four tools to clients of the 2025 specification, which the SDK also serves unless told not to | Unit tests in `connect.test.ts`, once as each kind of client |
| R22 | Return the rules for a prior authorization, what the policy asks for in its own full words, and the documents side by side, without saying whether a rule is met | Unit tests in `answers.test.ts`. One compares our own words with the few that are approved, so any verdict stands out |

**What may stand outside a quote (R9), and nothing else:**

- **The name of a patient,** with 60 characters at most, all parts together. A file with a longer one isn’t read, and the server doesn’t start.
- **Names of medicines, allergies, reactions and tests, and the words of a dose,** on one line. In one record, a name and what follows it have 60 characters at most together, so many short reactions count as one text. What is longer isn’t cut. It moves to a quote.
- **Units, kinds of documents, and titles of rules and policies,** on one line and with 60 characters at most. A longer one moves to a quote or isn’t shown.
- **Numbers of records, documents, rules, policies and services,** in a fixed form of letters and digits, and **the sign before a value,** one of the four in FHIR R4. With anything else, the file isn’t read.

Dates, values and statuses have a fixed form too. Hidden characters are taken out of all of these, without a count.

## 3. The four tools

| Tool | One question | Input | Answer |
|---|---|---|---|
| `find_patients` | Which made-up patients are there? | The start of a last name, at least two letters | Name, birth year, patient number |
| `get_patient_summary` | What is known about this patient? | Patient number, and how many rows to pass over, if wanted | Facts with their records, disagreements, what isn’t final, what wasn’t found, the text of notes as quotes, and the records that weren’t used, with the reason |
| `list_results` | How did one test change? | Patient number, one of five tests, a start date, and if wanted an end date and how many rows to pass over | Values with date, unit and status, newest first |
| `get_prior_auth_case` | Which evidence is there for this request? | Case number, and how many rows to pass over, if wanted | The rules of a made-up policy, and beside each rule what the policy asks for, as a quote, and the documents of that kind. No verdict |

**One resource:** `about://data`, with where the records come from and what they aren’t good for.
**One prompt:** “Summarize with records”, which asks for a record number behind each sentence.

There is no tool that takes a free search or an address. There is none that decides either: whether a rule is met is a question for a person, and [Proof Before Autonomy](https://github.com/j2project/proof-before-autonomy) shows how hard it is.

Two inputs weren’t in the plan. With a start date alone, a list that is cut after the newest 20 would never show the older ones, so there is an end date. It doesn’t help when more than 20 results are from one day, and other lists have no dates. So each cut list says “Ask again with skip: 20 for the next ones.”

**What leaves no log line.** None of it gets a record:

- Asking for the list of tools, the resource or the prompt. That isn’t a call of a tool.
- A message that asks for no answer.
- Over HTTP, a method other than `POST`, because it can’t hold a call. Older clients send one each time they connect. And bytes that never become a request.
- Over standard input, a message that never becomes a call: broken JSON, several messages in one, or a version of the protocol that nobody knows. The first two get no reply either. The SDK reads that input, and the server never hears of them.

## 4. Data

- **Patients:** six invented people, written for this repo as FHIR R4. They have full names to search for and record numbers without a name in them. One has three kidney results, one of them not final. One has 25 blood pressure readings. Each entry has a full address, and each allergy that isn’t a mistake has a clinical status, as FHIR R4 asks. Tests check these two rules. No FHIR validator has checked the records.
- **Codes:** the codes for medicines were looked up in RxNorm, and the codes for tests by name in a public LOINC search of the National Library of Medicine, on December 31, 2026. LOINC’s own site wasn’t read, so whether a code is still active wasn’t checked.
- **Rules for the summary:** an unchanged copy from [Visit Prep](https://github.com/j2project/visit-prep), with its commit and a fingerprint. The copy is newer than version 1.2.0 and not in a numbered version yet. Only `get_patient_summary` uses them. What they still get wrong, and what the server does about it, is in [0004](adr/0004-rules-and-cases-are-copied-from-two-repos.md). One patient, P-1005, has a medicine report that doesn’t say who it came from, and the answer says “source not stated”.
- **Prior authorization:** five made-up cases and one policy in two versions from [Proof Before Autonomy](https://github.com/j2project/proof-before-autonomy), copied the same way, without the expected answers that stand beside them there. They got new numbers, because some of the old ones give the answer away. They aren’t FHIR.
- **Two planted instructions:** one in a note of patient P-1003, written here, and one in a document of case C-205. The resource `about://data` names both. The demo shows the note. The document is in the data and the tests.

## 5. Tests

| Layer | Tool | Covers |
|---|---|---|
| Tools | Vitest | Each requirement on answers, limits and errors |
| The server | Vitest with the official client package, over both ways to connect, and with raw messages no client would send | The list, a call, a refusal, the log |
| The page’s words | Vitest | Whether they fit the recording |
| The demo page | Playwright | The recorded session, keyboard, focus, widths, axe |
| The protocol’s own inspector | By hand before a release. **Not done for 0.1.0 or 0.1.1:** it needs a newer version of Node than the one on the computer this was built on, 24.16 | That a client from somebody else understands the server |

## 6. What was tried before anything else

1. **One tool, both ways to connect, with version 2 of the SDK, on Node 24.** It works. Node runs the TypeScript files as they are.
2. **What the SDK does with wrong input.** It refuses it before a tool runs, as `isError` with the raw text of its checking library. An unknown tool gets a protocol error. In both cases our code never hears of it, so there would be no log line and no useful sentence. That is why a gate of our own stands in front (R5, R12). It uses a part of the SDK that is marked as experimental. The SDK also refuses some messages before that gate. Over HTTP, our entry sees the refusal and writes the line. Over standard input, nothing of ours stands before the SDK.
3. **The copied rules in a server.** Node loads them as they are. They put the words of a name, a dose and a reaction into their own sentences, whatever the words say. That is why long ones move to a quote before the rules see them (R9).
4. **The path for a stranger,** from the README to the first answer. The time is in the [architecture](architecture.md), Q4. A person who doesn’t know the repo hasn’t tried it yet.

## 7. What a real version would need

- Sign-in for each person, with that person’s rights, so the server never knows more than the one who asks.
- A connection to a record server with least access, and a privacy review.
- A person who approves in the assistant’s own window. This server can’t check that there is one.
- A test of what assistants do with the answers.
