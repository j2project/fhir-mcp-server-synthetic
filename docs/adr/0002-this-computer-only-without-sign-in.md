# 0002: This computer only, without sign-in

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
The specification offers sign-in as an option for HTTP. The records are made up and public.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| Listen on this computer only, no sign-in | Runs in a minute. Nothing to protect, and that is said openly | It can’t show how sign-in works |
| Sign-in with a test server | Shows more | Weeks of work that hide the point: four questions |
| Only standard input and output | The smallest surface | Leaves out HTTP, where the interesting checks are |

## Decision
Both ways to connect, HTTP on 127.0.0.1 only. The server refuses to start with any other address, or with the address of a record server.

## What follows
The checks for origin and host are needed all the same, because a web page can reach a server on the same computer.

## When to look again
When somebody wants to use it over a network. The answer until then is no.
