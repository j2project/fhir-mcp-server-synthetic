# 0005: The newest specification and version 2 of the SDK

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
The 2026-07-28 specification dropped the opening handshake and sessions. Version 2 of the TypeScript SDK follows it. Most examples online still show version 1.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| Specification 2026-07-28, SDK 2.6 | Current, simpler, each request stands alone. It also serves clients of the 2025 specification, unless told not to | Fewer examples to learn from. Two kinds of clients to test |
| The older package, 1.32 | Works with more assistants today | It stays on the 2025 specification, so the work would start out old |

## Decision
The newest, in line with the rule for all repos in this series: the newest version that passes every check. Older clients stay welcome, because the SDK serves them by default and many assistants haven’t moved yet.

## What follows
The README names the specification it follows and what it was tried with, with a date. For 0.1.0 that is the official client package and nothing else. The tests call the server once as a new client and once as an older one (R21).

The SDK refuses a wrong input by itself, in its own words and without telling our code. A gate in front of it gives each refusal a useful sentence and a log line. The part of the SDK it uses is marked as experimental, so the versions of both packages are fixed.

## When to look again
When a new specification comes out, or when a common assistant can’t connect.
