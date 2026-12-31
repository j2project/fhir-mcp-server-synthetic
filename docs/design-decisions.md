# Design decisions: FHIR MCP Server on Synthetic Records

Choices about the tools and the demo page, made on December 31, 2026. Choices about how it’s built are in the [decision records](adr/README.md).

| # | Decision | Turned down | Why | What it gives up |
|---|---|---|---|---|
| 1 | Tools are named after the question they answer | Names of record types | The assistant chooses by name and description. So does the person who approves | Longer names |
| 2 | “Not found” and “disagree” are part of each answer | Only facts | An assistant fills silence with a guess | Longer answers |
| 3 | Errors say what to do next | Error codes | An assistant that knows the next step stops trying at random | More sentences to look after |
| 4 | The demo page shows question, answer and log line side by side | A chat window | A chat would suggest that an AI is answering | Looks less familiar |
| 5 | The missing fifth tool is shown on the page, with the reason | Only the four tools | What it can’t do is the main point | It takes the best place on the page |
| 6 | The planted instruction is part of the recorded session | A clean session | It’s the first thing a security reviewer asks about | The demo has to explain more |
| 7 | Each step of the session has its own page and its own address | One long page | The question, the answer and the log line fit beside each other. A step can be sent to somebody, and Back works | The doors aren’t on screen while a step is open |
| 8 | Every quote looks the same, also the planted one | A warning on the planted note | The server can’t tell a good text from a bad one. A page that marks only the bad one would promise that it can | A visitor has to read the note to see the trick |
| 9 | “Which documents are there?” shows two documents that don’t agree and says that nobody compared them | Pointing out which one counts | That would be the first half of a verdict | More work for the person who reads it |
| 10 | The policy’s own words stand beside each rule, as a quote | Only the kind of document it asks for | “Therapy record” hides that the policy wants dates and six full weeks | Longer steps to read |
| 11 | After “Next”, focus goes to the heading of the new step | The start of the page’s content | A person with a screen reader hears where they are, and doesn’t pass ten links first | The page has its own small part for this instead of the shared one |
