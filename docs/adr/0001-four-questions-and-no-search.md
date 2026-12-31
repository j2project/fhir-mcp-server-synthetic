# 0001: Four fixed questions, no free search

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
FHIR has a rich search. Passing it through would be the shortest way to a server that can answer nearly anything.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| Four narrow tools | Everything it can give away fits on one page. Easy to test | Questions that nobody planned stay open |
| One tool that takes a FHIR search | Answers nearly everything | It gives away nearly everything. Nobody can review what an assistant will ask |
| One tool for each record type | In between | The assistant has to put the pieces together, and that is where mistakes happen |

## Decision
Four tools. Each answers one question that a person at work really has.

## What follows
- A new question needs a new tool and a new record here.
- The summary is made by tested rules in the server, not by the assistant.

## When to look again
When people who try it name the same missing question three times.
