# Contributing

## Set up

You need Node 24 or newer. `.nvmrc` names the version the checks use. Node runs the TypeScript files of the server as they are, so there is no build step for it.

```console
npm ci
npm run ask
npm run dev
npm run check
```

`npm run check` runs what GitHub runs: formatting, types, lint, unit tests with coverage, the build and the browser tests. The browser tests use the Chrome on your computer.

## Where things go

- **The server is in `server/`.** Only `log.ts` may import anything that writes, only `http.ts` may listen, and nothing may connect to another computer. A test reads the imports and fails if that changes.
- **A new question is a new tool,** with a file in `server/tools` and a [decision record](docs/adr/README.md): who needs it, and what it can give away. The approved words in `server/test/approved.json` have to change with it, and that is the moment to look twice. The file holds everything an assistant is told: the instructions, the tools, the resource and the prompt.
- **`server/copied` holds unchanged copies.** Each folder has a file that names the repo, the version and a fingerprint. If a rule has to change, change it in its own repo first. What the server does about faults in a copy is in [0004](docs/adr/0004-rules-and-cases-are-copied-from-two-repos.md). After a new copy, look whether each of them is still needed.
- **The page is in `src/`** and uses only types from the server. When an answer changes, run `npm run record` and look at what changed in `src/session.json`.
- **`src/system` is a copy.** It comes from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components). Change the part there, release it, and copy it here with that repo’s `scripts/sync-system.mjs`. The same goes for the files listed in `src/system/SYSTEM.json`.
- `index.html` and the files in `public` are made by a script in the same repo.
- [Design decisions](docs/design-decisions.md) says why things are the way they are. Read it before you change how something behaves. If a rule changes, change it in the [technical specification](docs/technical-specification.md) too.

## Pull requests

- One purpose for each. Formatting never travels with a change in behavior.
- A fault that is fixed has a test that fails without the fix.
- An exception to a lint rule names one rule, sits on one line and says why.
- Use made-up people and records only. A code from LOINC or RxNorm has to be a real one, looked up at the source.
