# Defects

What was wrong while version 0.1.0 was built, how it was found, and the test that would catch it now. A defect is listed when it was in code that already passed its tests, or when a check stopped it.

**Open:** none that is serious.

| # | What was wrong | Found by | How bad | Fix | Test that catches it now |
|---|---|---|---|---|---|
| 1 | A medicine report that names nobody, only a name or an organization as its source was “the patient reported” in the copied rules, version 1.2.0. A guard here caught only the reports without any source | the known-defects list | Serious | Corrected in Visit Prep, and copied again. The answer says “source not stated” | `answers.test.ts`, “a report that names … as its source says so”, and one for patient P-1005 |
| 2 | A medicine report or a note by another patient would have come back as the words of this one | the known-defects list | Medium. No record here is one | The report is listed as not used. The note says “another patient” | `answers.test.ts`, “a report by another patient” and “a note by another patient” |
| 3 | A record whose source is only a name, which FHIR allows, would have stopped the server from starting | a unit test | Medium | Such a source can be read now | The same tests as number 1 |
| 4 | A request that names a version of the policy nobody has got no word about it | the known-defects list | Medium. No case here is one | It’s shown as a disagreement | `answers.test.ts`, “R8 a case that names a version nobody has says so” |
| 5 | The test for unfinished results also passed when they were shown as results without a status | the known-defects list, by taking each guard out once | Medium | The test looks at the whole list and at the reason | `answers.test.ts`, “R20 a result that is … counts as …” |
| 6 | Two guards had no test that noticed when they were gone: the comparison of the whole web address of a caller, and comments on another patient’s result | the known-defects list, by taking each guard out once | Medium | Two tests more. The guards themselves were right | `connect.test.ts`, “R15 answers 403 to a web page”, and `answers.test.ts`, “R20 marks a note that isn’t finished” |
| 7 | “The record has no unit” was also said when there was one that is too long to show | the known-defects list | Small | It has its own sentence | `answers.test.ts`, “says when a unit, a date or a day is missing” |
| 8 | One letter and a space passed as “at least two letters” of a last name | the known-defects list | Small | Two letters are counted, not two characters | `server.test.ts`, “R4 R5 find_patients refuses …” |
| 9 | The second half of a slow double-click on “Next” pressed the next “Next” and skipped a step | the known-defects list | Small | Links to a step ignore it | `flow.spec.ts`, “a slow double-click” |
| 10 | The page said that a request was “checked against” a policy. The server doesn’t check requests | looking at the pictures | Medium | “The rules come from …” | `flow.spec.ts`, “the page gives no verdict” |
| 11 | A rule of the policy stood under “Other documents in the request” | looking at the pictures | Small | “Other rules and documents” | `flow.spec.ts`, “the page gives no verdict” |
| 12 | The page said that four questions are all an assistant gets to see. There is also a resource and a prompt | looking at the pictures | Small | The sentence speaks of questions only | None. Words are read by a person |
| 13 | “Final” and “Not final” were stretched into big circles | looking at the pictures | Small | They keep their own height | `flow.spec.ts`, “the raw answer is there” looks at the height |
| 14 | The mark on a quote was green, the color for evidence | looking at the pictures | Small | It’s indigo, the color for a person’s words | None. Colors are looked at by eye |
| 15 | Medicines on the list of records that weren’t used had no name | a unit test | Small | The list names the medicine | `answers.test.ts`, the test that leaves a stopped medicine out |
| 16 | “Looked through all 1 results” and “1 hidden characters were taken out” | a unit test, and the known-defects list | Small | Both sentences work with one | `answers.test.ts`, R7 and R9 |
| 17 | The build held source maps, which nobody needs online | the known-defects list | Small | They’re no longer made | None. The build folder was looked at |
