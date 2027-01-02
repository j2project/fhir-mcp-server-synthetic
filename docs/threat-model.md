# Threat model: FHIR MCP Server on Synthetic Records

Status: built, version 0.1.1. January 1, 2027.

Scope: the server, both ways to connect, the log and the recorded session. Out of scope: the assistant, its model and vendor, and the computer it runs on. This is not a claim of security, compliance or certification.

## What needs protecting

1. The records: nobody gets more than the four questions give.
2. The assistant’s judgment: text from a record must not look like an order.
3. The log: it has to say what happened.

## Threats

“How bad, how likely” is a judgment, not a measurement. It’s made for a real version, because made-up patients can’t be hurt.

| ID | Flow | What could go wrong | Kind | How bad, how likely | Control | Tested by | What remains |
|---|---|---|---|---|---|---|---|
| T1 | F1 | The assistant is talked into changing a record | Elevation of privilege | High, likely to be tried | There is no such tool, and no code that could do it. The server also works when Node forbids it to write anywhere but the log | R1, R2 | Another server, or a tool of the assistant’s own, may have one |
| T2 | F1 | Input is used to reach a file or an address | Tampering | High, possible | Fixed values and lengths. Numbers are looked up in a list, never used as a path | R3, R4 | Nothing known |
| T3 | F3 | A record holds an instruction, and the assistant follows it | Text that carries instructions | High, likely | Notes, comments, documents and the words of a policy come back as `quoted_text`, without hidden characters. Names, doses and reactions stand in our sentences only if they are short and on one line, all of one record together. Longer ones move to a quote. Numbers and signs have a fixed form | R9 | Marking is a hint. A model can still follow it, and this server can’t prevent that. 60 characters in a name or a dose are enough for a short order, and three records can hold three of them |
| T4 | F4 | The assistant passes the records on to another tool or its vendor | Information disclosure | High, likely | Small answers, at most 20 rows in a list, one patient at a time | R10 | This is how assistants work. For real records it needs an agreement and a person who approves |
| T5 | F1 | A web page in the browser talks to the server on this computer | Spoofing | High, possible | Only 127.0.0.1, with checks of origin and host | R14, R15 | A program on the same computer can still call it |
| T6 | F1 | The server gets used for something its caller isn’t allowed to do | Elevation of privilege | High, possible in a real version | It has no rights that the caller lacks: the files are public. It accepts no passes and hands none on | R16 | A real version needs sign-in first, and this table again |
| T7 | F4 | A fact is wrong or missing, and sounds certain | A confident wrong answer | High, possible | Record numbers, disagreements and “not found” are part of the answer | R6, R7, R8 | The assistant may drop them when it writes its own sentence |
| T8 | F1 | Calls without end keep the server busy | Denial of service | Low, possible | Small data, all in memory, limits on length and rows. A request over HTTP can have 64 KB at most | R4, R10 | The log grows with each call, and nothing cuts it. The person can stop the server |
| T9 | F1 | Tool descriptions are changed so that they carry instructions | Text that carries instructions | High, unlikely | Descriptions are part of the code, and the test compares everything an assistant is told word for word with the approved text: instructions, names, descriptions, inputs, the resource and the prompt | R1 | Someone who gets a bad change approved |
| T10 | F5 | The log tells which patients somebody asked about | Information disclosure | High, possible in a real version | Numbers and no names, no content, a file on this computer only | R12 | A number leads to a person for anyone who has the records. A real version needs rules for who reads the log and when it’s deleted |
| T11 | F4 | The assistant turns the evidence into a verdict, and somebody takes it for ours | A confident wrong answer | High, likely | The server returns rules and passages, and says that it doesn’t decide | R22 | The assistant writes its own sentence |
| T12 | F5 | A call leaves no trace | Repudiation | Medium, possible | The gate writes the line before the answer goes out. The HTTP entry writes one for each request it or the SDK turns away. If a line can’t be written, there is no answer, and without a log the server doesn’t start | R12 | Over standard input, a message that never becomes a call leaves no line, such as broken JSON or an unknown version of the protocol. Over HTTP, a method other than `POST` leaves none. Neither does asking for the list of tools, the resource or the prompt. None of these gets a record. Anyone who can write files on this computer can change the log |

## Did we do a good enough job?

For made-up records on one computer, yes, as far as we can tell ourselves. Each control in the table is code with a test. To see whether the tests notice, 73 guards were taken out of the code one at a time while it was built. For 69, a test failed at once. Three had no test that noticed, and have one now. The last one has a second one behind it, in the SDK.

Then an AI reviewer that didn’t build it looked for what we had missed. It ran a fresh copy, changed records in memory, sent raw messages over both ways to connect, and took out guards of its own choice. It found fifteen points, three of them serious, and eight guards that could go without a test of their own noticing. All fifteen are repaired, and each is in [Defects](defects.md). After that, 49 guards were taken out one at a time, all the new ones among them. For each of them, a test failed.

The reviewer didn’t use a real screen reader, a browser other than Chrome, an assistant, the protocol’s own inspector or a FHIR validator. It is a program, and it can miss what a person from the field would see at once. No such person has checked this: no clinician, no one who builds record systems, no one who works in security.

Not good enough for anything else:

- T3, T4 and T11 can’t be solved by a server. It can mark a text and say that it doesn’t decide. What an assistant makes of it wasn’t looked at. The README says so near the top.
- No person outside this project has reviewed the server. The tests use the official client package, once as a client of 2026 and once as one of 2025. No assistant and no other client was tried.
- The gate that writes the log uses a part of the SDK that is marked as experimental. After each update of the SDK, the tests for R5 and R12 have to pass before anything else counts.

Do it again before the server gets sign-in, a network address or a fifth tool.
