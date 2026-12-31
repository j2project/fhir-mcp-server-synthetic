# 0004: Rules and cases are copied from two repos, unchanged

- Status: Accepted
- Date: 2026-12-31
- Decided by: Julian Gutierrez

## Situation
Visit Prep already turns records into facts with sources. Proof Before Autonomy already has made-up cases and policies. Writing both again would create a second version of the truth. Julian Gutierrez decided on December 31, 2026 to reuse both and to say so.

A look into the code showed the limits. The patients in Visit Prep are called “Walter B.”, so a search by last name finds nothing. Only the rule for the whole summary can be used from outside. And the rules that judge a case are written in Python.

## Options
| Option | What it gives | What it costs |
|---|---|---|
| A copy with a version and a fingerprint | This repo runs alone. A check notices any change | A correction there has to be brought over |
| A shared package | One source | Something to publish and look after for two users |
| New rules here | Freedom | Two answers to “what is a fact?” |

## Decision
A copy of the summary rules and of the five cases, in their own folder, with a file that says where they’re from. New here: the patients, and the readers for notes and for results over time. The logic that judges a case isn’t copied or written again, so the server returns evidence and no verdict.

## What follows
Nobody edits the copied files. If a rule has to change, it changes in Visit Prep first.

That happened once while this was built. Version 1.2.0 said “the patient reported” about a report without a source. It was corrected in Visit Prep, and the corrected file was copied, so this copy is newer than 1.2.0.

The cases have new numbers here, C-201 to C-205. Some of the old ones, such as “golden-ok”, give the answer away. The file beside them names the old number of each and says what was left out.

Two weak places in the copied rules are handled outside of them, before or after they run:
- They call any patient “the patient”, also when a medicine report names another one as its source. Such a report never reaches them here, and the answer lists it as not used.
- They show a value without a unit and don’t say that the unit is missing. The answer adds that.

## When to look again
When a third repo needs the same rules.
