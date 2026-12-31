# 0003: The online demo replays a session recorded by a script

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
GitHub Pages can’t run the server. Julian Gutierrez decided on December 31, 2026 that this demo shows a recorded session on GitHub Pages and that the server runs locally and in the checks. Who makes the calls in the recording is described here.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| A script with a fixed list of calls | The same each time. The checks can record again and compare | It doesn’t show how an AI chooses |
| A session with a real assistant | More lifelike | Different each time, and it makes a claim about an AI that one session can’t support |
| Only text in the README | No work | Few people read JSON |

## Decision
A script. The page says so in its first line.

## What follows
- The recording can’t get out of date without a red check (R17).
- The README shows how to connect a real assistant, for people who want to see that.

## When to look again
When there is a test of how assistants behave, with enough sessions to say something.
