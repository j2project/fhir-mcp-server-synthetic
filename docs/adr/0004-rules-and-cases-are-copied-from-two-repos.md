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

That happened three times while this was built, so this copy is newer than version 1.2.0:

1. Version 1.2.0 said “the patient reported” about a report without a source.
2. The independent AI review of this server found three more faults. Every blood pressure got “mmHg”, whatever the record said, and lost its “<” or “>”. A code counted as a test although it came from another list of codes. And “Looked through all 8 records” was said about a chart with nine.
3. A second look found that a value was compared with the lab’s range although the range had another unit.

The second correction also closed two weak places that this server had worked around: a value without a unit was shown without a word about it, and a report by another patient counted as a report by this one. The third did the same for the range. The work-arounds are gone. The copy stays as it is for version 0.1.0.

Version 0.1.1 takes a newer copy, in which the rules read an allergy’s status only from the list FHIR names for it. The server still refuses a chart with any other, so such a status never reaches them.

The cases have new numbers here, C-201 to C-205. Some of the old ones, such as “golden-ok”, give the answer away. The file beside them names the old number of each and says what was left out.

What the copied rules still get wrong is handled outside of them, before or after they run:

| What the rules do | What this server does about it |
|---|---|
| Compare a value with the first of the lab’s ranges, also when there are several and another one is meant for this patient | It keeps the ranges from them when there is more than one. The value stays, and the answer says why there is no range |
| Print any sign that stands before a value | It reads only the four signs of FHIR R4 |
| Put names, doses and reactions into their sentences as they are, however many there are | Long ones move to a quote first, all of one record counted together |
| Say “Nothing here says whether the patient takes it” and “This clinic has no order under that name”. They don’t search notes, and a record may have been left out | It says these two sentences in its own words. A test fails when a new copy says them in another way |
| Say that a test wasn’t found when there is one that can’t be used, and point to a list by a name the answer doesn’t have | It says that there is one, how many weren’t used, and which list has the reason |

Two limits stay, and no record here meets them. The rules sort dates as text, so two moments in different time zones can change places. And with an order or a test that has only a month, the sentence that a test is older than the order can be missing or too much. A test looks at the first one in the records of this repo.

## When to look again
When a third repo needs the same rules.
